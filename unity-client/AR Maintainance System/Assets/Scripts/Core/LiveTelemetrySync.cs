using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;
using TMPro;
using Newtonsoft.Json;
using IndusXR.DigitalTwin;

namespace IndusXR.Core
{
    [Serializable]
    public class LiveTelemetryEnvelope
    {
        public string machineId;
        public SensorPacketDto reading;
        public List<ActiveFaultDto> activeFaults;
    }

    [Serializable]
    public class SensorPacketDto
    {
        // Supports both temperatureC and temperature
        [JsonProperty("temperatureC")] public float? temperatureC;
        [JsonProperty("temperature")] public float? temperatureAlt;

        // Supports vibrationMmPerSec, vibrationMmSec, and vibration
        [JsonProperty("vibrationMmPerSec")] public float? vibrationMmPerSec;
        [JsonProperty("vibrationMmSec")] public float? vibrationMmSecAlt;
        [JsonProperty("vibration")] public float? vibrationAlt;

        // Supports currentAmps, currentAmp, and current
        [JsonProperty("currentAmps")] public float? currentAmps;
        [JsonProperty("currentAmp")] public float? currentAmpAlt;
        [JsonProperty("current")] public float? currentAlt;

        // Supports voltageV and voltage
        [JsonProperty("voltageV")] public float? voltageV;
        [JsonProperty("voltage")] public float? voltageAlt;

        [JsonProperty("rpm")] public float? rpm;
        [JsonProperty("status")] public string status;

        public float ResolvedTemperature => temperatureC ?? temperatureAlt ?? 0f;
        public float ResolvedVibration => vibrationMmPerSec ?? vibrationMmSecAlt ?? vibrationAlt ?? 0f;
        public float ResolvedCurrent => currentAmps ?? currentAmpAlt ?? currentAlt ?? 0f;
        public float ResolvedRpm => rpm ?? 0f;

        public string ResolvedStatus
        {
            get
            {
                if (!string.IsNullOrWhiteSpace(status)) return status.ToUpperInvariant();
                if (ResolvedTemperature > 82f || ResolvedVibration > 4.5f) return "CRITICAL";
                if (ResolvedTemperature > 70f || ResolvedVibration > 3.0f) return "WARNING";
                return "NORMAL";
            }
        }
    }

    [Serializable]
    public class ActiveFaultDto
    {
        public string faultCode;
        public string title;
        public string severity;
        public string affectedComponentKey;
    }

    /// <summary>
    /// Streams live sensor telemetry and active faults from the Node.js backend,
    /// drives real-time Rotor/CoolingFan RPM rotation, and highlights overheating or
    /// vibrating components in 3D when a fault is triggered in the web dashboard.
    /// </summary>
    public class LiveTelemetrySync : MonoBehaviour
    {
        [Header("Backend & References")]
        public string apiBaseUrl = "http://localhost:5000/api";
        public string machineId = "MACHINE-001";
        public float pollIntervalSeconds = 1.0f;

        public MotorDigitalTwinController motorController;
        public TextMeshProUGUI telemetryStatusText;

        private Transform _rotorTransform;
        private Transform _fanTransform;
        private float _currentRpm = 1480f;

        private void Start()
        {
            if (motorController != null)
            {
                foreach (var node in motorController.componentNodes)
                {
                    if (node == null) continue;
                    if (node.componentKey == "Rotor") _rotorTransform = node.transform;
                    if (node.componentKey == "CoolingFan") _fanTransform = node.transform;
                }
            }

            StartCoroutine(PollTelemetryLoop());
        }

        private void Update()
        {
            // Smooth visual shaft/rotor/fan rotation scaled from live RPM
            float visualDegPerSec = (_currentRpm / 60f) * 18f;
            if (_rotorTransform != null)
                _rotorTransform.Rotate(Vector3.right, visualDegPerSec * Time.deltaTime, Space.Self);
            if (_fanTransform != null)
                _fanTransform.Rotate(Vector3.right, visualDegPerSec * Time.deltaTime, Space.Self);
        }

        private IEnumerator PollTelemetryLoop()
        {
            WaitForSeconds wait = new WaitForSeconds(pollIntervalSeconds);
            while (true)
            {
                string url = $"{apiBaseUrl.TrimEnd('/')}/telemetry/{machineId}/live";
                using UnityWebRequest req = UnityWebRequest.Get(url);
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    LiveTelemetryEnvelope payload =
                        JsonConvert.DeserializeObject<LiveTelemetryEnvelope>(req.downloadHandler.text);

                    if (payload?.reading != null)
                    {
                        ApplyTelemetry(payload.reading, payload.activeFaults);
                    }
                }

                yield return wait;
            }
        }

        private void ApplyTelemetry(SensorPacketDto r, List<ActiveFaultDto> faults)
        {
            float temp = r.ResolvedTemperature;
            float vib = r.ResolvedVibration;
            float curr = r.ResolvedCurrent;
            float rpm = r.ResolvedRpm;
            string statusLabel = r.ResolvedStatus;

            _currentRpm = rpm;

            // Update top-left telemetry HUD badge
            if (telemetryStatusText != null)
            {
                string statusColor = statusLabel == "CRITICAL" ? "#F87171" :
                                     statusLabel == "WARNING"  ? "#FBBF24" : "#4ADE80";

                string faultBanner = (faults != null && faults.Count > 0)
                    ? $"\n<color=#F87171>ALERT [{faults[0].severity}]: {faults[0].title} ({faults[0].affectedComponentKey})</color>"
                    : "\n<color=#4ADE80>HEALTH: NOMINAL (NO ACTIVE FAULTS)</color>";

                telemetryStatusText.text =
                    $"<b>LIVE TELEMETRY ({machineId})</b>  <color={statusColor}>[{statusLabel}]</color>\n" +
                    $"Temp: {temp:F1} °C  |  Vib: {vib:F2} mm/s  |  RPM: {rpm:F0}  |  Current: {curr:F1} A" +
                    faultBanner;
            }

            // Highlight affected component in 3D if a fault or thermal/vibration threshold is exceeded
            if (motorController != null)
            {
                if (faults != null && faults.Count > 0 && !string.IsNullOrEmpty(faults[0].affectedComponentKey))
                {
                    motorController.HighlightComponent(faults[0].affectedComponentKey);
                }
                else if (temp > 82f)
                {
                    motorController.HighlightComponent("Stator");
                }
                else if (vib > 4.5f)
                {
                    motorController.HighlightComponent("Bearings");
                }
            }
        }
    }
}