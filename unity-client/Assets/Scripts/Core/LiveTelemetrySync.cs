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
    /// Streams live 1 Hz telemetry readings and active fault alerts from the Node.js backend,
    /// driving motor RPM rotation, HUD status badges, and automatic red fault highlighting.
    /// </summary>
    public class LiveTelemetrySync : MonoBehaviour
    {
        public MotorDigitalTwinController motorController;
        public MaintenanceHUDController hudController;
        public float pollIntervalSeconds = 1.0f;

        private string _apiBaseUrl;
        private string _machineId;
        private Coroutine _pollRoutine;

        public void StartSync(string apiBaseUrl, string machineId)
        {
            _apiBaseUrl = apiBaseUrl;
            _machineId = machineId;

            if (_pollRoutine != null)
            {
                StopCoroutine(_pollRoutine);
            }
            _pollRoutine = StartCoroutine(PollTelemetryLoop());
        }

        private IEnumerator PollTelemetryLoop()
        {
            while (!string.IsNullOrEmpty(_machineId))
            {
                using (UnityWebRequest req = UnityWebRequest.Get($"{_apiBaseUrl}/telemetry/{_machineId}"))
                {
                    yield return req.SendWebRequest();

                    if (req.result == UnityWebRequest.Result.Success)
                    {
                        TelemetryResponse data = JsonConvert.DeserializeObject<TelemetryResponse>(req.downloadHandler.text);
                        ApplyTelemetry(data);
                    }
                }

                yield return new WaitForSeconds(pollIntervalSeconds);
            }
        }

        private void ApplyTelemetry(TelemetryResponse data)
        {
            if (data == null) return;

            TelemetryReadingDto latest = (data.readings != null && data.readings.Count > 0)
                ? data.readings[data.readings.Count - 1]
                : null;

            List<string> faultedComponents = new List<string>();
            bool hasCritical = false;
            string alertSummary = "NORMAL";

            if (data.faults != null)
            {
                foreach (TelemetryFaultDto fault in data.faults)
                {
                    if (!fault.resolved)
                    {
                        hasCritical = true;
                        if (!string.IsNullOrEmpty(fault.affectedComponentKey) && !faultedComponents.Contains(fault.affectedComponentKey))
                        {
                            faultedComponents.Add(fault.affectedComponentKey);
                        }
                        alertSummary = $"ALERT [CRITICAL] {fault.faultType} ({fault.affectedComponentKey})";
                    }
                }
            }

            if (motorController != null)
            {
                if (latest != null)
                {
                    motorController.SetLiveRpm(latest.rpm);
                }
                motorController.SetFaultedComponents(faultedComponents);
            }

            if (hudController != null && latest != null)
            {
                hudController.RenderTelemetry(latest, alertSummary, hasCritical);
            }
        }
    }
}
