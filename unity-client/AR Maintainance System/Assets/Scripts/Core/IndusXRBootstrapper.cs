using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;
using Newtonsoft.Json;
using IndusXR.DigitalTwin;
using IndusXR.UI;

namespace IndusXR.Core
{
    /// <summary>
    /// Entry-point controller that parses deep-link URI arguments (indusxr://launch?token=...&api=...),
    /// auto-fetches the latest active dev session token when testing inside the Unity Editor,
    /// hydrates the dynamic machine & procedure configuration from the Node.js backend,
    /// and synchronizes step progress back to MongoDB.
    /// </summary>
    public class IndusXRBootstrapper : MonoBehaviour
    {
        [Header("Backend Configuration")]
        public string apiBaseUrl = "http://localhost:5000/api";
        [TextArea] public string fallbackLaunchToken = "";

        [Header("Scene Controllers")]
        public MotorDigitalTwinController motorController;
        public List<MachineTwinEntry> machineTwins = new List<MachineTwinEntry>();
        public MaintenanceHUDController hudController;
        public LiveTelemetrySync telemetrySync;
        public ComponentInspectorController componentInspector;
        public OrbitCameraRig orbitCameraRig;
        public StepChoreographyPlayer choreographyPlayer;

        [Serializable]
        public class MachineTwinEntry
        {
            public string machineId;
            public MotorDigitalTwinController controller;
        }

        [Header("Play Mode Live Sync")]
        public float sessionPollSeconds = 1.5f;
        public float heartbeatIntervalSeconds = 3.0f;

        private string _activeToken;
        private long _lastLaunchSeq = -1;
        private BootstrapResponse _sessionData;

        public string ActiveLaunchToken => _activeToken;

        private int _currentStepIndex = 0;
        private int _currentGuideIndex = 0;
        private bool _isCompleted = false;
        private bool _hasBootstrapped = false;
        private Coroutine _sessionPollRoutine;
        private Coroutine _heartbeatRoutine;
        private readonly HashSet<int> _completedStepNumbers = new HashSet<int>();

        private void Start()
        {
            if (componentInspector == null) componentInspector = FindFirstObjectByType<ComponentInspectorController>();
            if (orbitCameraRig == null && Camera.main != null) orbitCameraRig = Camera.main.GetComponent<OrbitCameraRig>();
            if (choreographyPlayer == null) choreographyPlayer = FindFirstObjectByType<StepChoreographyPlayer>();

            Application.deepLinkActivated += OnDeepLinkActivated;

            if (!string.IsNullOrEmpty(Application.absoluteURL))
            {
                OnDeepLinkActivated(Application.absoluteURL);
            }
            else if (!string.IsNullOrWhiteSpace(fallbackLaunchToken))
            {
                _activeToken = fallbackLaunchToken.Trim();
                StartCoroutine(FetchBootstrapConfig());
            }
            else
            {
                StartCoroutine(AutoFetchLatestDevToken());
            }

            _sessionPollRoutine = StartCoroutine(PollLatestSessionLoop());
            _heartbeatRoutine = StartCoroutine(HeartbeatLoop());
        }

        private void OnDestroy()
        {
            Application.deepLinkActivated -= OnDeepLinkActivated;
            if (_sessionPollRoutine != null) StopCoroutine(_sessionPollRoutine);
            if (_heartbeatRoutine != null) StopCoroutine(_heartbeatRoutine);
        }

        private void OnDeepLinkActivated(string url)
        {
            Uri uri = new Uri(url);
            string query = uri.Query.TrimStart('?');
            foreach (string pair in query.Split('&'))
            {
                string[] kv = pair.Split('=');
                if (kv.Length == 2)
                {
                    if (kv[0] == "token") _activeToken = Uri.UnescapeDataString(kv[1]).Trim();
                    if (kv[0] == "api") apiBaseUrl = Uri.UnescapeDataString(kv[1]).Trim();
                }
            }

            if (!string.IsNullOrEmpty(_activeToken))
            {
                StartCoroutine(FetchBootstrapConfig());
            }
        }

        private IEnumerator AutoFetchLatestDevToken()
        {
            string url = $"{apiBaseUrl.TrimEnd('/')}/unity/latest-dev-session";
            using UnityWebRequest req = UnityWebRequest.Get(url);
            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                Debug.LogError($"[IndusXR] Auto-session fetch failed ({req.responseCode}): {req.error}");
                hudController?.ShowError($"Backend unreachable ({req.responseCode}) — check server on {apiBaseUrl}");
                yield break;
            }

            LatestSessionResponse resp =
                JsonConvert.DeserializeObject<LatestSessionResponse>(req.downloadHandler.text);

            if (resp != null && !string.IsNullOrWhiteSpace(resp.launchToken))
            {
                _activeToken = resp.launchToken.Trim();
                _lastLaunchSeq = resp.launchSeq;
                Debug.Log($"[IndusXR] Auto-fetched active session token (seq={_lastLaunchSeq}, {resp.machineId}).");
                StartCoroutine(FetchBootstrapConfig());
            }
            else
            {
                Debug.LogWarning("[IndusXR] Backend response did not contain a valid launchToken.");
            }
        }

        private IEnumerator PollLatestSessionLoop()
        {
            WaitForSeconds wait = new WaitForSeconds(Mathf.Max(0.5f, sessionPollSeconds));
            while (true)
            {
                yield return wait;
                string url = $"{apiBaseUrl.TrimEnd('/')}/unity/latest-session";
                using UnityWebRequest req = UnityWebRequest.Get(url);
                yield return req.SendWebRequest();

                if (req.result != UnityWebRequest.Result.Success)
                {
                    continue;
                }

                LatestSessionResponse resp = null;
                try
                {
                    resp = JsonConvert.DeserializeObject<LatestSessionResponse>(req.downloadHandler.text);
                }
                catch (Exception ex)
                {
                    Debug.LogWarning($"[IndusXR] Could not parse latest-session response: {ex.Message}");
                    continue;
                }

                if (resp != null && !string.IsNullOrWhiteSpace(resp.launchToken) && resp.launchSeq != _lastLaunchSeq)
                {
                    bool isHotSwitch = _hasBootstrapped;
                    _lastLaunchSeq = resp.launchSeq;
                    _activeToken = resp.launchToken.Trim();
                    Debug.Log($"[IndusXR] {(isHotSwitch ? "Hot-switching" : "Loading")} session seq={_lastLaunchSeq} ({resp.machineId} / {resp.mode}).");
                    yield return StartCoroutine(FetchBootstrapConfig());
                }
            }
        }

        private IEnumerator HeartbeatLoop()
        {
            WaitForSeconds wait = new WaitForSeconds(Mathf.Max(1.0f, heartbeatIntervalSeconds));
            while (true)
            {
                string payload = JsonConvert.SerializeObject(new
                {
                    sessionId = _sessionData != null ? _sessionData.sessionId : "",
                    machineId = _sessionData?.machine != null ? _sessionData.machine.machineId : "",
                    mode = _sessionData != null ? _sessionData.mode : "DIGITAL_TWIN",
                    clientKind = Application.isEditor ? "UNITY_EDITOR" : "UNITY_PLAYER"
                });

                string url = $"{apiBaseUrl.TrimEnd('/')}/unity/heartbeat";
                using UnityWebRequest req = new UnityWebRequest(url, "POST");
                req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(payload));
                req.downloadHandler = new DownloadHandlerBuffer();
                req.SetRequestHeader("Content-Type", "application/json");
                yield return req.SendWebRequest();

                yield return wait;
            }
        }

        public void RefreshSession()
        {
            StartCoroutine(AutoFetchLatestDevToken());
        }

        private IEnumerator FetchBootstrapConfig()
        {
            string url = $"{apiBaseUrl.TrimEnd('/')}/unity/bootstrap";
            using UnityWebRequest req = UnityWebRequest.Get(url);
            req.SetRequestHeader("Authorization", $"Bearer {_activeToken}");

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                Debug.LogError($"[IndusXR] Bootstrap failed ({req.responseCode}): {req.error}");
                yield break;
            }

            _sessionData = JsonConvert.DeserializeObject<BootstrapResponse>(req.downloadHandler.text);
            if (_sessionData == null || _sessionData.machine == null)
            {
                Debug.LogError("[IndusXR] Bootstrap payload was empty or malformed.");
                yield break;
            }

            _hasBootstrapped = true;
            _completedStepNumbers.Clear();
            _isCompleted = false;
            _currentGuideIndex = 0;

            if (_sessionData.session != null)
            {
                if (_sessionData.session.completedSteps != null)
                {
                    foreach (CompletedStepDto cs in _sessionData.session.completedSteps)
                    {
                        _completedStepNumbers.Add(cs.stepNumber);
                    }
                }
                if (string.Equals(_sessionData.session.status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                {
                    _isCompleted = true;
                }
            }

            Debug.Log($"[IndusXR] Hydrated {_sessionData.machine.machineId} in {_sessionData.mode} mode ({_completedStepNumbers.Count} steps already done).");

            hudController?.ClearError();
            bool twinFound = ActivateMachineTwin(_sessionData.machine.machineId);

            if (hudController != null)
            {
                string twinNote = twinFound ? "" : "  |  [NO UNITY PREFAB]";
                hudController.SetConnectionStatus($"CONNECTED ({_sessionData.mode})  |  {_sessionData.machine.machineId} ({_sessionData.machine.name})  |  TECH: {_sessionData.technicianName}{twinNote}");

                if (_sessionData.datasetInfo != null)
                {
                    hudController.RenderDatasetInfo(_sessionData.datasetInfo);
                }

                if (_sessionData.troubleshootGuides != null && _sessionData.troubleshootGuides.Count > 0)
                {
                    hudController.RenderTroubleshootGuide(_sessionData.troubleshootGuides[0], 0, _sessionData.troubleshootGuides.Count);
                }
                else
                {
                    hudController.RenderTroubleshootGuide(null, 0, 0);
                }
            }

            if (twinFound && motorController != null)
            {
                motorController.InitializeComponents(_sessionData.machine.components);
            }

            if (telemetrySync != null)
            {
                telemetrySync.StartSync(apiBaseUrl, _sessionData.machine.machineId);
            }

            if (_isCompleted && _sessionData.procedure != null)
            {
                hudController?.RenderCompleted(_sessionData.procedure.title);
                if (_sessionData.procedure.steps != null)
                {
                    hudController?.RenderStepRoadmap(_sessionData.procedure.steps, -1, _completedStepNumbers);
                }
            }
            else
            {
                int startIndex = 0;
                if (_sessionData.procedure?.steps != null)
                {
                    for (int i = 0; i < _sessionData.procedure.steps.Count; i++)
                    {
                        if (!_completedStepNumbers.Contains(_sessionData.procedure.steps[i].stepNumber))
                        {
                            startIndex = i;
                            break;
                        }
                    }
                }
                ApplyStep(startIndex);
            }
        }

        private bool ActivateMachineTwin(string machineId)
        {
            if (machineTwins == null || machineTwins.Count == 0)
            {
                return motorController != null;
            }

            MotorDigitalTwinController matched = null;
            foreach (MachineTwinEntry entry in machineTwins)
            {
                if (entry?.controller == null) continue;
                bool isMatch = string.Equals(entry.machineId, machineId, StringComparison.OrdinalIgnoreCase);
                entry.controller.gameObject.SetActive(isMatch);
                if (isMatch) matched = entry.controller;
            }

            if (matched != null)
            {
                motorController = matched;
                if (telemetrySync != null) telemetrySync.motorController = matched;
                if (componentInspector != null)
                {
                    componentInspector.CloseInspector();
                    componentInspector.motorController = matched;
                }
                if (orbitCameraRig != null) orbitCameraRig.target = matched.transform;
                return true;
            }

            motorController = null;
            if (telemetrySync != null) telemetrySync.motorController = null;
            if (componentInspector != null)
            {
                componentInspector.CloseInspector();
                componentInspector.motorController = null;
            }
            string warn = $"No Unity prefab assigned for {machineId}. Run menu IndusXR -> Sync All 10 Machines (GLB -> Prefabs + Scene).";
            Debug.LogWarning($"[IndusXR] {warn}");
            hudController?.ShowError(warn);
            return false;
        }

        public void CycleTroubleshootGuide()
        {
            if (_sessionData?.troubleshootGuides == null || _sessionData.troubleshootGuides.Count == 0) return;
            _currentGuideIndex = (_currentGuideIndex + 1) % _sessionData.troubleshootGuides.Count;
            TroubleshootGuideDto guide = _sessionData.troubleshootGuides[_currentGuideIndex];
            hudController?.RenderTroubleshootGuide(guide, _currentGuideIndex, _sessionData.troubleshootGuides.Count);
            if (motorController != null && !string.IsNullOrEmpty(guide.affectedComponentKey))
            {
                motorController.HighlightComponent(guide.affectedComponentKey);
            }
        }

        public void SetScenario(string scenario)
        {
            if (_sessionData?.machine == null || string.IsNullOrWhiteSpace(scenario)) return;
            StartCoroutine(PostScenario(scenario.Trim().ToUpperInvariant()));
        }

        private IEnumerator PostScenario(string scenario)
        {
            string url = $"{apiBaseUrl.TrimEnd('/')}/telemetry/{_sessionData.machine.machineId}/simulate";
            string json = JsonConvert.SerializeObject(new { scenario });
            using UnityWebRequest req = new UnityWebRequest(url, "POST");
            req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(json));
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            yield return req.SendWebRequest();

            if (req.result == UnityWebRequest.Result.Success)
            {
                Debug.Log($"[IndusXR] Set scenario {scenario} for {_sessionData.machine.machineId}.");
                hudController?.ClearError();
            }
            else
            {
                hudController?.ShowError($"Scenario update failed ({req.responseCode}): {req.error}");
            }
        }

        public void ToggleActiveXRay()
        {
            if (motorController != null) motorController.ToggleXRayMode();
        }

        public void ToggleActiveExplodedView()
        {
            if (motorController != null) motorController.ToggleExplodedView();
        }

        public void ApplyStep(int index)
        {
            if (_sessionData?.procedure?.steps == null || index < 0 || index >= _sessionData.procedure.steps.Count)
                return;

            _currentStepIndex = index;
            StepDto step = _sessionData.procedure.steps[index];

            if (motorController != null)
            {
                motorController.HighlightComponent(step.associatedComponentKey);
                motorController.TriggerStepAnimation(step.animationTrigger);
            }

            if (choreographyPlayer != null && _sessionData?.machine != null)
            {
                choreographyPlayer.motorController = motorController;
                choreographyPlayer.PlayStep(_sessionData.machine.machineId, step.stepNumber);
            }

            if (hudController != null)
            {
                hudController.RenderStep(step, index + 1, _sessionData.procedure.steps.Count);
                hudController.RenderStepRoadmap(_sessionData.procedure.steps, index, _completedStepNumbers);
            }
        }

        /// <summary>
        /// Parameterless wrapper for Unity UI Button onClick events.
        /// </summary>
        public void CompleteCurrentStepVerified()
        {
            CompleteCurrentStep(true);
        }

        public void PreviousStep()
        {
            if (_sessionData?.procedure?.steps == null) return;
            if (_currentStepIndex > 0)
            {
                ApplyStep(_currentStepIndex - 1);
            }
        }

        public void NextStep()
        {
            if (_sessionData?.procedure?.steps == null) return;
            if (_currentStepIndex < _sessionData.procedure.steps.Count - 1)
            {
                ApplyStep(_currentStepIndex + 1);
            }
        }

        public void CompleteCurrentStep(bool safetyVerified)
        {
            if (_sessionData?.procedure?.steps == null) return;
            StepDto step = _sessionData.procedure.steps[_currentStepIndex];

            if (step.isSafetyCritical && !safetyVerified)
            {
                Debug.LogWarning("[IndusXR] Safety-critical step requires explicit verification!");
                return;
            }

            StartCoroutine(PostStepProgress(step.stepNumber, safetyVerified));
        }

        private IEnumerator PostStepProgress(int stepNumber, bool safetyVerified)
        {
            string json = JsonConvert.SerializeObject(new
            {
                stepNumber,
                safetyVerified,
                notes = $"Verified in Unity ({_sessionData.mode})"
            });

            string url = $"{apiBaseUrl.TrimEnd('/')}/unity/progress";
            using UnityWebRequest req = new UnityWebRequest(url, "POST");
            byte[] bodyRaw = Encoding.UTF8.GetBytes(json);
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.SetRequestHeader("Authorization", $"Bearer {_activeToken}");

            yield return req.SendWebRequest();

            if (req.result == UnityWebRequest.Result.Success)
            {
                Debug.Log($"[IndusXR] Synced Step {stepNumber} completion to MongoDB.");
                hudController?.ClearError();
                _completedStepNumbers.Add(stepNumber);

                int totalSteps = _sessionData.procedure.steps.Count;
                if (_completedStepNumbers.Count >= totalSteps)
                {
                    _isCompleted = true;
                    hudController?.RenderStepRoadmap(_sessionData.procedure.steps, -1, _completedStepNumbers);
                    hudController?.RenderCompleted(_sessionData.procedure.title);
                }
                else if (_currentStepIndex < totalSteps - 1)
                {
                    ApplyStep(_currentStepIndex + 1);
                }
                else
                {
                    hudController?.RenderStepRoadmap(_sessionData.procedure.steps, _currentStepIndex, _completedStepNumbers);
                }
            }
            else
            {
                string serverMsg = req.error;
                if (!string.IsNullOrEmpty(req.downloadHandler?.text))
                {
                    try
                    {
                        Dictionary<string, object> errObj = JsonConvert.DeserializeObject<Dictionary<string, object>>(req.downloadHandler.text);
                        if (errObj != null && errObj.TryGetValue("message", out object msg) && msg != null)
                        {
                            serverMsg = msg.ToString();
                        }
                    }
                    catch { }
                }
                Debug.LogWarning($"[IndusXR] Step {stepNumber} rejected ({req.responseCode}): {serverMsg}");
                hudController?.ShowError(serverMsg);
            }
        }
    }
}