using System;
using System.Collections;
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
    /// fetches the dynamic machine & procedure configuration from the Node.js backend,
    /// and synchronizes step progress back to MongoDB.
    /// </summary>
    public class IndusXRBootstrapper : MonoBehaviour
    {
        [Header("Backend Configuration")]
        public string apiBaseUrl = "http://localhost:5000/api";
        [TextArea] public string fallbackLaunchToken = "";

        [Header("Scene Controllers")]
        public MotorDigitalTwinController motorController;
        public MaintenanceHUDController hudController;

        private string _activeToken;
        private BootstrapResponse _sessionData;
        private int _currentStepIndex = 0;

        private void Start()
        {
            Application.deepLinkActivated += OnDeepLinkActivated;

            if (!string.IsNullOrEmpty(Application.absoluteURL))
            {
                OnDeepLinkActivated(Application.absoluteURL);
            }
            else if (!string.IsNullOrEmpty(fallbackLaunchToken))
            {
                _activeToken = fallbackLaunchToken;
                StartCoroutine(FetchBootstrapConfig());
            }
            else
            {
                Debug.LogWarning("[IndusXR] No launch token supplied. Paste a launchToken from React into fallbackLaunchToken.");
            }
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
                    if (kv[0] == "token") _activeToken = Uri.UnescapeDataString(kv[1]);
                    if (kv[0] == "api") apiBaseUrl = Uri.UnescapeDataString(kv[1]);
                }
            }

            if (!string.IsNullOrEmpty(_activeToken))
            {
                StartCoroutine(FetchBootstrapConfig());
            }
        }

        private IEnumerator FetchBootstrapConfig()
        {
            using UnityWebRequest req = UnityWebRequest.Get($"{apiBaseUrl}/unity/bootstrap");
            req.SetRequestHeader("Authorization", $"Bearer {_activeToken}");

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                Debug.LogError($"[IndusXR] Bootstrap failed: {req.error}");
                yield break;
            }

            _sessionData = JsonConvert.DeserializeObject<BootstrapResponse>(req.downloadHandler.text);
            Debug.Log($"[IndusXR] Hydrated {_sessionData.machine.machineId} in {_sessionData.mode} mode.");

            if (motorController != null)
            {
                motorController.InitializeComponents(_sessionData.machine.components);
            }

            ApplyStep(0);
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
            }
        }

        public void CompleteCurrentStep(bool safetyVerified)
        {
            if (_sessionData == null) return;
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

            using UnityWebRequest req = new UnityWebRequest($"{apiBaseUrl}/unity/progress", "POST");
            byte[] bodyRaw = Encoding.UTF8.GetBytes(json);
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.SetRequestHeader("Authorization", $"Bearer {_activeToken}");

            yield return req.SendWebRequest();

            if (req.result == UnityWebRequest.Result.Success && _currentStepIndex < _sessionData.procedure.steps.Count - 1)
            {
                ApplyStep(_currentStepIndex + 1);
            }
        }
    }
}
