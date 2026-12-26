using System.Collections;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.EventSystems;
using UnityEngine.Networking;
using Newtonsoft.Json;
using IndusXR.Core;

namespace IndusXR.DigitalTwin
{
    public class ComponentInspectorController : MonoBehaviour
    {
        [Header("References")]
        public MotorDigitalTwinController motorController;
        public LiveTelemetrySync telemetrySync;

        [Header("Audit Metadata")]
        public string technicianName = "Senior Field Technician";
        public string technicianBadgeId = "TECH-104";

        [Header("UI Panel & Fields")]
        public GameObject inspectorPanel;
        public Text panelTitleText;
        public Text componentSpecsText;
        public Text faultStatusText;
        public Button resolveFaultButton;
        public Button closeInspectorButton;

        private MotorComponentNode _selectedNode;
        private IndusXRBootstrapper _bootstrapper;
        private int _resolutionStage = 0;
        private bool _isSubmitting = false;
        private System.Collections.Generic.List<CompletedStepDto> _completedSteps = new System.Collections.Generic.List<CompletedStepDto>();

        [System.Serializable]
        public class CompletedStepDto
        {
            public int stepNumber;
            public string label;
            public string stateChange;
            public string completedAt;
            public bool safetyVerified;
        }

        private void Start()
        {
            _bootstrapper = GetComponent<IndusXRBootstrapper>();
            if (_bootstrapper == null)
            {
                _bootstrapper = FindObjectOfType<IndusXRBootstrapper>();
            }

            if (inspectorPanel != null)
            {
                inspectorPanel.SetActive(false);
            }

            if (resolveFaultButton != null)
            {
                resolveFaultButton.onClick.RemoveListener(OnResolveFaultClicked);
                resolveFaultButton.onClick.AddListener(OnResolveFaultClicked);
            }

            if (closeInspectorButton != null)
            {
                closeInspectorButton.onClick.RemoveListener(CloseInspector);
                closeInspectorButton.onClick.AddListener(CloseInspector);
            }
        }

        private void Update()
        {
            if (Input.GetMouseButtonDown(0))
            {
                if (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject())
                    return;

                if (Camera.main == null) return;

                Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
                RaycastHit[] hits = Physics.RaycastAll(ray, 100f);
                System.Array.Sort(hits, (a, b) => a.distance.CompareTo(b.distance));

                MotorComponentNode selected = null;
                MotorComponentNode fallbackShell = null;
                bool passThroughShell = motorController != null && motorController.IsXRayEnabled;

                foreach (RaycastHit hit in hits)
                {
                    MotorComponentNode node = hit.collider.GetComponentInParent<MotorComponentNode>();
                    if (node == null) continue;

                    if (passThroughShell && node.isOuterShell)
                    {
                        if (fallbackShell == null) fallbackShell = node;
                        continue;
                    }

                    selected = node;
                    break;
                }

                if (selected == null) selected = fallbackShell;
                if (selected != null)
                {
                    SelectComponent(selected);
                }
            }
        }

        public void SelectComponent(MotorComponentNode node)
        {
            if (_selectedNode != node)
            {
                _selectedNode = node;
                _resolutionStage = 0;
                _completedSteps.Clear();
            }
            if (motorController != null && node != null)
            {
                motorController.HighlightComponent(node.componentKey);
            }

            if (inspectorPanel != null)
            {
                inspectorPanel.SetActive(true);
            }

            UpdateInspectorDisplay();
        }

        public void CloseInspector()
        {
            _selectedNode = null;
            _resolutionStage = 0;
            _completedSteps.Clear();
            if (motorController != null)
            {
                motorController.HighlightComponent("");
            }
            if (inspectorPanel != null)
            {
                inspectorPanel.SetActive(false);
            }
        }

        private void UpdateInspectorDisplay()
        {
            if (_selectedNode == null) return;

            if (panelTitleText != null)
            {
                panelTitleText.text = $"COMPONENT INSPECTOR: {_selectedNode.componentKey}";
            }

            ComponentDto meta = _selectedNode.metadata;
            if (componentSpecsText != null)
            {
                string partNum = meta != null && !string.IsNullOrEmpty(meta.partNumber) ? meta.partNumber : "MTR-PART-" + _selectedNode.componentKey.ToUpper();
                string mat = meta != null && !string.IsNullOrEmpty(meta.material) ? meta.material : "Industrial Cast Iron / Copper";
                string desc = meta != null && !string.IsNullOrEmpty(meta.description) ? meta.description : "Digital twin sub-assembly component node.";
                string range = meta != null && !string.IsNullOrEmpty(meta.normalOperatingRange) ? meta.normalOperatingRange : "Nominal limits";

                componentSpecsText.text =
                    $"<b>Component:</b> {_selectedNode.name} ({_selectedNode.componentKey})\n" +
                    $"<b>Part Number:</b> {partNum}\n" +
                    $"<b>Material:</b> {mat}\n" +
                    $"<b>Normal Range:</b> {range}\n" +
                    $"<b>Description:</b> {desc}";
            }

            if (faultStatusText != null && telemetrySync != null)
            {
                TelemetryFaultDto fault = telemetrySync.GetActiveFaultForComponent(_selectedNode.componentKey);
                if (fault != null && !fault.resolved)
                {
                    if (_resolutionStage == 0)
                    {
                        faultStatusText.text = $"<color=#F87171><b>ACTIVE FAULT [{fault.severity}]:</b> {fault.faultType}\n{fault.description}</color>\n<color=#FBBF24><b>GUIDED RESOLUTION:</b> Click button to begin Step 1 (Isolate & LOTO).</color>";
                    }
                    else if (_resolutionStage == 1)
                    {
                        faultStatusText.text = $"<color=#F87171><b>ACTIVE FAULT [{fault.severity}]:</b> {fault.faultType}</color>\n<color=#FBBF24><b>STEP 1/3 COMPLETED:</b> Isolate & LOTO verified.\nReady for Step 2 (Repair Component).</color>";
                    }
                    else if (_resolutionStage == 2)
                    {
                        faultStatusText.text = $"<color=#F87171><b>ACTIVE FAULT [{fault.severity}]:</b> {fault.faultType}</color>\n<color=#FBBF24><b>STEP 2/3 COMPLETED:</b> Repair done.\nReady for Step 3 (Verify & Save Audit).</color>";
                    }

                    if (resolveFaultButton != null)
                    {
                        resolveFaultButton.gameObject.SetActive(true);
                        Text btnText = resolveFaultButton.GetComponentInChildren<Text>();
                        if (btnText != null)
                        {
                            if (_resolutionStage == 0) btnText.text = "Step 1/3: Isolate & LOTO";
                            else if (_resolutionStage == 1) btnText.text = "Step 2/3: Repair Component";
                            else if (_resolutionStage == 2) btnText.text = "Step 3/3: Verify & Save Audit";
                        }
                    }
                }
                else
                {
                    faultStatusText.text = "<color=#4ADE80><b>STATUS:</b> NOMINAL (NO ACTIVE FAULTS)</color>";
                    if (resolveFaultButton != null) resolveFaultButton.gameObject.SetActive(false);
                    _resolutionStage = 0;
                    _completedSteps.Clear();
                }
            }
        }

        private void OnResolveFaultClicked()
        {
            if (_selectedNode == null || telemetrySync == null || _isSubmitting) return;

            if (_resolutionStage == 0)
            {
                _resolutionStage = 1;
                if (motorController != null)
                {
                    motorController.SetLotoIsolatedState(true);
                }
                _completedSteps.Add(new CompletedStepDto
                {
                    stepNumber = 1,
                    label = "Isolate & LOTO",
                    stateChange = "Power disconnected, LOTO padlock applied",
                    completedAt = System.DateTime.UtcNow.ToString("o"),
                    safetyVerified = true
                });
                UpdateHudBanner("Step 1/3 Complete: Isolate & LOTO verified.");
                UpdateInspectorDisplay();
            }
            else if (_resolutionStage == 1)
            {
                _resolutionStage = 2;
                if (motorController != null)
                {
                    motorController.SetExplodedState(true);
                    motorController.ApplyStepRepairVisuals(_selectedNode.componentKey);
                }
                _completedSteps.Add(new CompletedStepDto
                {
                    stepNumber = 2,
                    label = "Repair Component",
                    stateChange = "Worn components replaced, torque verified",
                    completedAt = System.DateTime.UtcNow.ToString("o"),
                    safetyVerified = true
                });
                UpdateHudBanner("Step 2/3 Complete: Repair done.");
                UpdateInspectorDisplay();
            }
            else if (_resolutionStage == 2)
            {
                _resolutionStage = 3;
                _completedSteps.Add(new CompletedStepDto
                {
                    stepNumber = 3,
                    label = "Verify & Save Audit",
                    stateChange = "Diagnostics nominal, audit log saved",
                    completedAt = System.DateTime.UtcNow.ToString("o"),
                    safetyVerified = true
                });
                UpdateHudBanner("Step 3/3: Verifying & Saving Audit...");
                StartCoroutine(ResolveFaultRequest(_selectedNode.componentKey));
            }
        }

        private void UpdateHudBanner(string message)
        {
            GameObject hudCanvasObj = GameObject.Find("MaintenanceHUDCanvas");
            if (hudCanvasObj != null)
            {
                Text[] texts = hudCanvasObj.GetComponentsInChildren<Text>(true);
                foreach (var t in texts)
                {
                    if (t.name.Contains("Instruction") || t.name.Contains("Banner") || t.name.Contains("Status") || t.name.Contains("Step"))
                    {
                        t.text = message;
                    }
                }
            }
        }

        private void HandleResolveFailure(string message)
        {
            _isSubmitting = false;
            if (resolveFaultButton != null) resolveFaultButton.interactable = true;

            // Restore the final step so the technician can retry after fixing auth/network.
            _resolutionStage = 2;
            if (_completedSteps.Count > 0)
            {
                _completedSteps.RemoveAt(_completedSteps.Count - 1);
            }

            UpdateInspectorDisplay();
            if (faultStatusText != null)
            {
                faultStatusText.text += $"\n<color=#F87171><b>ERROR:</b> {message}</color>";
            }
            UpdateHudBanner($"Fault Resolution Failed: {message}");
            Debug.LogError($"[IndusXR] Failed to resolve fault for component: {message}");
        }

        private IEnumerator ResolveFaultRequest(string componentKey)
        {
            _isSubmitting = true;
            if (resolveFaultButton != null) resolveFaultButton.interactable = false;

            if (_bootstrapper == null)
            {
                _bootstrapper = GetComponent<IndusXRBootstrapper>();
                if (_bootstrapper == null)
                {
                    _bootstrapper = FindObjectOfType<IndusXRBootstrapper>();
                }
            }

            string launchToken = _bootstrapper != null ? _bootstrapper.ActiveLaunchToken : null;
            if (string.IsNullOrWhiteSpace(launchToken))
            {
                HandleResolveFailure("Unity launch token unavailable. Relaunch from the web portal.");
                yield break;
            }

            string baseUrl = telemetrySync.apiBaseUrl;
            string machineId = telemetrySync.machineId;
            if (string.IsNullOrEmpty(baseUrl)) baseUrl = "http://localhost:5000/api";
            if (string.IsNullOrEmpty(machineId)) machineId = "MACHINE-001";

            string url = $"{baseUrl.TrimEnd('/')}/telemetry/{machineId}/faults/resolve-component";

            // Identity and execution mode are derived on the server from the verified launch token.
            string json = JsonConvert.SerializeObject(new
            {
                componentKey = componentKey,
                completedSteps = _completedSteps,
                resolutionNotes = $"Completed 3-step guided resolution for {componentKey} via Unity Digital Twin"
            });

            using UnityWebRequest req = new UnityWebRequest(url, "PATCH");
            byte[] bodyRaw = System.Text.Encoding.UTF8.GetBytes(json);
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.SetRequestHeader("Authorization", $"Bearer {launchToken.Trim()}");

            yield return req.SendWebRequest();

            if (req.result == UnityWebRequest.Result.Success)
            {
                _isSubmitting = false;
                if (resolveFaultButton != null) resolveFaultButton.interactable = true;
                Debug.Log($"[IndusXR] Successfully resolved fault for component {componentKey} with 3-step audit");
                UpdateHudBanner("Fault Resolved & Audit Logged Successfully!");
                if (motorController != null)
                {
                    motorController.SetExplodedState(false);
                    motorController.SetLotoIsolatedState(false);
                }
                _resolutionStage = 0;
                _completedSteps.Clear();
                UpdateInspectorDisplay();
            }
            else if (req.responseCode == 401 || req.responseCode == 403)
            {
                HandleResolveFailure(
                    $"Authorization failed ({req.responseCode}). The Unity launch token is invalid or expired; relaunch from the web portal."
                );
            }
            else
            {
                string reason = string.IsNullOrEmpty(req.error)
                    ? $"HTTP {req.responseCode}"
                    : $"HTTP {req.responseCode}: {req.error}";
                HandleResolveFailure(reason);
            }
        }
    }
}
