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

        private void Start()
        {
            if (inspectorPanel != null)
            {
                inspectorPanel.SetActive(false);
            }

            if (resolveFaultButton != null)
            {
                resolveFaultButton.onClick.AddListener(OnResolveFaultClicked);
            }

            if (closeInspectorButton != null)
            {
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
                if (Physics.Raycast(ray, out RaycastHit hit, 100f))
                {
                    MotorComponentNode node = hit.collider.GetComponent<MotorComponentNode>();
                    if (node != null)
                    {
                        SelectComponent(node);
                    }
                }
            }
        }

        public void SelectComponent(MotorComponentNode node)
        {
            _selectedNode = node;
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
                    faultStatusText.text = $"<color=#F87171><b>ACTIVE FAULT [{fault.severity}]:</b> {fault.faultType}\n{fault.description}</color>";
                    if (resolveFaultButton != null) resolveFaultButton.gameObject.SetActive(true);
                }
                else
                {
                    faultStatusText.text = "<color=#4ADE80><b>STATUS:</b> NOMINAL (NO ACTIVE FAULTS)</color>";
                    if (resolveFaultButton != null) resolveFaultButton.gameObject.SetActive(false);
                }
            }
        }

        private void OnResolveFaultClicked()
        {
            if (_selectedNode == null || telemetrySync == null) return;
            StartCoroutine(ResolveFaultRequest(_selectedNode.componentKey));
        }

        private IEnumerator ResolveFaultRequest(string componentKey)
        {
            string baseUrl = telemetrySync.apiBaseUrl;
            string machineId = telemetrySync.machineId;
            if (string.IsNullOrEmpty(baseUrl)) baseUrl = "http://localhost:5000/api";
            if (string.IsNullOrEmpty(machineId)) machineId = "MACHINE-001";

            string url = $"{baseUrl.TrimEnd('/')}/telemetry/{machineId}/faults/resolve-component";
            string json = JsonConvert.SerializeObject(new
            {
                componentKey = componentKey,
                technicianName = technicianName,
                technicianBadgeId = technicianBadgeId,
                executionMode = "UNITY_DIGITAL_TWIN",
                resolutionNotes = $"Resolved {componentKey} fault via Unity 3D Component Inspector"
            });

            using UnityWebRequest req = new UnityWebRequest(url, "PATCH");
            byte[] bodyRaw = System.Text.Encoding.UTF8.GetBytes(json);
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");

            yield return req.SendWebRequest();

            if (req.result == UnityWebRequest.Result.Success)
            {
                Debug.Log($"[IndusXR] Successfully resolved fault for component {componentKey}");
                UpdateInspectorDisplay();
            }
            else
            {
                Debug.LogError($"[IndusXR] Failed to resolve fault for {componentKey}: {req.error}");
            }
        }
    }
}
