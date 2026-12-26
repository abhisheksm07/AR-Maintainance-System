using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;
using Newtonsoft.Json;
using IndusXR.DigitalTwin;
using IndusXR.UI;

namespace IndusXR.Core
{
    /// <summary>
    /// Streams live telemetry and active faults from the Node.js backend,
    /// driving motor RPM rotation, HUD status badges, and component fault tracking.
    /// </summary>
    public class LiveTelemetrySync : MonoBehaviour
    {
        public MotorDigitalTwinController motorController;
        public MaintenanceHUDController hudController;
        public float pollIntervalSeconds = 0.5f;

        public string apiBaseUrl = "http://localhost:5000/api";
        public string machineId = "MACHINE-001";

        private Coroutine _pollRoutine;
        private Dictionary<string, TelemetryFaultDto> _activeFaultsDict = new Dictionary<string, TelemetryFaultDto>();

        public void StartSync(string apiBaseUrl, string machineId)
        {
            this.apiBaseUrl = apiBaseUrl;
            this.machineId = machineId;

            if (_pollRoutine != null)
            {
                StopCoroutine(_pollRoutine);
            }
            _pollRoutine = StartCoroutine(PollTelemetryLoop());
        }

        private void Start()
        {
            if (_pollRoutine == null && !string.IsNullOrEmpty(machineId))
            {
                _pollRoutine = StartCoroutine(PollTelemetryLoop());
            }
        }

        private IEnumerator PollTelemetryLoop()
        {
            WaitForSeconds wait = new WaitForSeconds(pollIntervalSeconds);
            while (true)
            {
                string url = $"{apiBaseUrl.TrimEnd('/')}/telemetry/{machineId}";
                using UnityWebRequest req = UnityWebRequest.Get(url);
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    TelemetryResponse data = JsonConvert.DeserializeObject<TelemetryResponse>(req.downloadHandler.text);
                    ApplyTelemetry(data);
                }

                yield return wait;
            }
        }

        private void ApplyTelemetry(TelemetryResponse data)
        {
            if (data == null) return;

            _activeFaultsDict.Clear();
            List<string> faultedComponents = new List<string>();
            bool hasCritical = false;
            string alertSummary = "NORMAL";

            if (data.faults != null)
            {
                foreach (TelemetryFaultDto fault in data.faults)
                {
                    if (!fault.resolved)
                    {
                        if (!string.IsNullOrEmpty(fault.affectedComponentKey))
                        {
                            _activeFaultsDict[fault.affectedComponentKey] = fault;
                            if (!faultedComponents.Contains(fault.affectedComponentKey))
                            {
                                faultedComponents.Add(fault.affectedComponentKey);
                            }
                        }
                        if (fault.severity == "CRITICAL")
                        {
                            hasCritical = true;
                        }
                        alertSummary = $"ALERT [{fault.severity}] {fault.faultType} ({fault.affectedComponentKey})";
                    }
                }
            }

            TelemetryReadingDto latest = (data.readings != null && data.readings.Count > 0)
                ? data.readings[data.readings.Count - 1]
                : null;

            if (motorController != null)
            {
                if (latest != null)
                {
                    motorController.SetLiveRpm(latest.rpm);
                }
                motorController.SetFaultedComponents(faultedComponents);

                string activeFaultMode = "RUNNING";
                string activeFaultPart = "";
                if (data.faults != null)
                {
                    foreach (TelemetryFaultDto f in data.faults)
                    {
                        if (!f.resolved)
                        {
                            activeFaultMode = f.faultType;
                            activeFaultPart = f.affectedComponentKey;
                            break;
                        }
                    }
                }
                motorController.SetMachineVisualState(activeFaultMode, activeFaultPart);
            }

            if (hudController != null)
            {
                if (data.datasetInfo != null)
                {
                    hudController.RenderDatasetInfo(data.datasetInfo);
                }

                if (latest != null)
                {
                    string srcLabel = !string.IsNullOrEmpty(latest.source)
                        ? latest.source
                        : (data.datasetInfo != null ? data.datasetInfo.source : "");
                    string srcText = !string.IsNullOrEmpty(latest.datasetRef)
                        ? $"{srcLabel} · {latest.datasetRef}"
                        : srcLabel;
                    hudController.RenderTelemetry(latest, alertSummary, hasCritical, srcText);
                }
            }
        }

        public TelemetryFaultDto GetActiveFaultForComponent(string componentKey)
        {
            if (string.IsNullOrEmpty(componentKey)) return null;
            if (_activeFaultsDict.TryGetValue(componentKey, out TelemetryFaultDto fault) && !fault.resolved)
            {
                return fault;
            }
            return null;
        }
    }
}
