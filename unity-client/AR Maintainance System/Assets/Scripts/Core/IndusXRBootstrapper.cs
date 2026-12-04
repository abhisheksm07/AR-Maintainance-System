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
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
    /// auto-fetches the latest active dev session token when testing inside the Unity Editor,
    /// hydrates the dynamic machine & procedure configuration from the Node.js backend,
    /// and synchronizes step progress back to MongoDB.
=======
    /// or automatically polls the backend for the latest web-portal launch session in Editor Play mode,
    /// fetches the dynamic machine & procedure configuration, and synchronizes step progress back to MongoDB.
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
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

        [Serializable]
        public class MachineTwinEntry
        {
            public string machineId;
            public MotorDigitalTwinController controller;
        }

        private string _activeToken;
        private BootstrapResponse _sessionData;
        private int _currentStepIndex = 0;
        private bool _isCompleted = false;
        private readonly HashSet<int> _completedStepNumbers = new HashSet<int>();

        private void Start()
        {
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
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
                StartCoroutine(AutoFetchLatestDevToken());
=======
                StartCoroutine(PollLatestSessionAndConnect());
            }
        }

        private IEnumerator PollLatestSessionAndConnect()
        {
            if (hudController != null)
            {
                hudController.SetConnectionStatus("WAITING FOR WEB PORTAL LAUNCH...");
            }

            while (string.IsNullOrEmpty(_activeToken))
            {
                using (UnityWebRequest req = UnityWebRequest.Get($"{apiBaseUrl}/unity/latest-session"))
                {
                    yield return req.SendWebRequest();

                    if (req.result == UnityWebRequest.Result.Success)
                    {
                        LatestSessionResponse latest = JsonConvert.DeserializeObject<LatestSessionResponse>(req.downloadHandler.text);
                        if (latest != null && !string.IsNullOrEmpty(latest.launchToken))
                        {
                            _activeToken = latest.launchToken;
                            Debug.Log($"[IndusXR] Auto-connected to web portal session {latest.sessionId} ({latest.machineId}).");
                            StartCoroutine(FetchBootstrapConfig());
                            yield break;
                        }
                    }
                }

                yield return new WaitForSeconds(2.0f);
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
            }
        }

        private void OnDestroy()
        {
            Application.deepLinkActivated -= OnDeepLinkActivated;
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
                yield break;
            }

            Dictionary<string, string> resp =
                JsonConvert.DeserializeObject<Dictionary<string, string>>(req.downloadHandler.text);

            if (resp != null && resp.TryGetValue("launchToken", out string token) && !string.IsNullOrWhiteSpace(token))
            {
                _activeToken = token.Trim();
                Debug.Log("[IndusXR] Auto-fetched active session token from backend.");
                StartCoroutine(FetchBootstrapConfig());
            }
            else
            {
                Debug.LogWarning("[IndusXR] Backend response did not contain a valid launchToken.");
            }
        }

        private IEnumerator FetchBootstrapConfig()
        {
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
            string url = $"{apiBaseUrl.TrimEnd('/')}/unity/bootstrap";
            using UnityWebRequest req = UnityWebRequest.Get(url);
=======
            if (hudController != null)
            {
                hudController.SetConnectionStatus("CONNECTING TO BACKEND...");
            }

            using UnityWebRequest req = UnityWebRequest.Get($"{apiBaseUrl}/unity/bootstrap");
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
            req.SetRequestHeader("Authorization", $"Bearer {_activeToken}");

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
                Debug.LogError($"[IndusXR] Bootstrap failed ({req.responseCode}): {req.error}");
=======
                Debug.LogError($"[IndusXR] Bootstrap failed: {req.error}");
                if (hudController != null)
                {
                    hudController.SetConnectionStatus($"ERROR: {req.error}");
                }
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
                yield break;
            }

            _sessionData = JsonConvert.DeserializeObject<BootstrapResponse>(req.downloadHandler.text);
            if (_sessionData == null || _sessionData.machine == null)
            {
                Debug.LogError("[IndusXR] Bootstrap payload was empty or malformed.");
                yield break;
            }

            Debug.Log($"[IndusXR] Hydrated {_sessionData.machine.machineId} in {_sessionData.mode} mode.");

            ActivateMachineTwin(_sessionData.machine.machineId);

            if (hudController != null)
            {
                hudController.SetConnectionStatus($"CONNECTED  |  {_sessionData.machine.machineId} ({_sessionData.machine.name})  |  TECH: {_sessionData.technicianName}");
            }

            if (motorController != null)
            {
                motorController.InitializeComponents(_sessionData.machine.components);
            }

            if (telemetrySync != null)
            {
                telemetrySync.StartSync(apiBaseUrl, _sessionData.machine.machineId);
            }

            ApplyStep(0);
        }

        private void ActivateMachineTwin(string machineId)
        {
            if (machineTwins == null || machineTwins.Count == 0) return;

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
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
            if (_sessionData?.procedure?.steps == null) return;
=======
            if (_sessionData == null || _isCompleted) return;
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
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
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
                Debug.Log($"[IndusXR] Synced Step {stepNumber} completion to MongoDB.");
=======
                _completedStepNumbers.Add(stepNumber);
                Debug.Log($"[IndusXR] Step {stepNumber} synced to MongoDB.");
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
                if (_currentStepIndex < _sessionData.procedure.steps.Count - 1)
                {
                    ApplyStep(_currentStepIndex + 1);
                }
<<<<<<< HEAD:unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs
            }
            else
            {
                Debug.LogError($"[IndusXR] Failed to sync progress ({req.responseCode}): {req.error}");
=======
                else
                {
                    _isCompleted = true;
                    if (motorController != null) motorController.HighlightComponent("");
                    if (hudController != null)
                    {
                        hudController.RenderStepRoadmap(_sessionData.procedure.steps, -1, _completedStepNumbers);
                        hudController.RenderCompleted(_sessionData.procedure.title);
                    }
                }
            }
            else
            {
                Debug.LogError($"[IndusXR] Failed to sync step {stepNumber}: {req.error}");
>>>>>>> bf05cf0720e11fca678cfa0371420c7cceaa9c57:unity-client/Assets/Scripts/Core/IndusXRBootstrapper.cs
            }
        }
    }
}