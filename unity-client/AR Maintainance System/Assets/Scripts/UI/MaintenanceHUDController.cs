using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.UI;
using IndusXR.Core;

namespace IndusXR.UI
{
    public class MaintenanceHUDController : MonoBehaviour
    {
        [Header("Connection & Telemetry")]
        public Text connectionStatusText;
        public Text telemetryText;
        public Text alertBannerText;

        [Header("Optional Parity Panels (safe to leave unassigned)")]
        public Text datasetBadgeText;
        public Text troubleshootGuideText;
        public Text statusErrorText;

        [Header("Step Roadmap Sidebar")]
        public Text stepRoadmapText;

        [Header("Procedure Step Detail HUD")]
        public Text stepCounterText;
        public Text stepTitleText;
        public Text instructionsText;
        public Text dosText;
        public Text dontsText;
        public Text safetyWarningText;

        private float _errorStickyUntil = 0f;

        public void SetConnectionStatus(string status)
        {
            if (connectionStatusText != null)
            {
                connectionStatusText.text = status;
            }
        }

        public void RenderTelemetry(TelemetryReadingDto reading, string alertSummary, bool isCritical)
        {
            RenderTelemetry(reading, alertSummary, isCritical, null);
        }

        public void RenderTelemetry(TelemetryReadingDto reading, string alertSummary, bool isCritical, string sourceLabel)
        {
            if (telemetryText != null && reading != null)
            {
                string srcSuffix = string.IsNullOrEmpty(sourceLabel) ? "" : $"   |   {sourceLabel}";
                telemetryText.text =
                    $"TEMP: {reading.temperatureC:F1} °C   |   VIB: {reading.vibrationMmS:F2} mm/s   |   RPM: {reading.rpm:F0}   |   TORQUE: {reading.torqueNm:F1} Nm{srcSuffix}";
            }

            if (alertBannerText != null && Time.unscaledTime >= _errorStickyUntil)
            {
                alertBannerText.text = alertSummary;
                alertBannerText.color = isCritical ? new Color(1f, 0.30f, 0.30f) : new Color(0.35f, 0.95f, 0.55f);
            }
        }

        public void RenderDatasetInfo(DatasetInfoDto info)
        {
            if (datasetBadgeText == null || info == null) return;
            string tag = info.source == "REAL_DATASET" ? "REAL CSV" : info.source == "BENCHMARK_TRACE" ? "BENCHMARK" : "SIMULATED";
            datasetBadgeText.text = $"[{tag}] {info.datasetName}";
        }

        public void RenderTroubleshootGuide(TroubleshootGuideDto guide, int index, int total)
        {
            if (troubleshootGuideText == null) return;
            if (guide == null)
            {
                troubleshootGuideText.text = "No troubleshooting guides loaded for this machine.";
                return;
            }

            StringBuilder sb = new StringBuilder();
            sb.AppendLine($"<b>ASSIST {index + 1}/{total} [{guide.severity}] — {guide.title}</b>");
            sb.AppendLine($"Component: {guide.affectedComponentKey}  |  Est. {guide.estimatedMinutes} min");
            sb.AppendLine(guide.summary);
            if (guide.immediateFixes != null && guide.immediateFixes.Count > 0)
            {
                sb.AppendLine("Immediate Fixes:");
                foreach (string fix in guide.immediateFixes)
                {
                    sb.AppendLine($"• {fix}");
                }
            }
            if (!string.IsNullOrEmpty(guide.safetyWarning))
            {
                sb.AppendLine($"<color=#F87171>Safety: {guide.safetyWarning}</color>");
            }
            troubleshootGuideText.text = sb.ToString();
        }

        public void ShowError(string message)
        {
            if (statusErrorText != null)
            {
                statusErrorText.text = message;
                statusErrorText.color = new Color(1f, 0.42f, 0.42f);
                return;
            }
            if (alertBannerText != null)
            {
                _errorStickyUntil = Time.unscaledTime + 5f;
                alertBannerText.text = message;
                alertBannerText.color = new Color(1f, 0.42f, 0.42f);
            }
        }

        public void ClearError()
        {
            _errorStickyUntil = 0f;
            if (statusErrorText != null)
            {
                statusErrorText.text = "";
            }
        }

        public void RenderStepRoadmap(List<StepDto> steps, int activeIndex, HashSet<int> completedSteps)
        {
            if (stepRoadmapText == null || steps == null) return;

            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < steps.Count; i++)
            {
                StepDto s = steps[i];
                bool isDone = completedSteps != null && completedSteps.Contains(s.stepNumber);
                bool isActive = i == activeIndex;

                string tag = isDone ? "<color=#4ADE80>[DONE]</color>" : isActive ? "<color=#38BDF8>[ACTIVE]</color>" : "<color=#64748B>[WAIT]</color>";
                string safetyTag = s.isSafetyCritical ? " <color=#F87171>[LOTO]</color>" : "";
                string titleColor = isActive ? "#FFFFFF" : isDone ? "#86EFAC" : "#94A3B8";

                if (isActive)
                {
                    sb.AppendLine($"<b><color=#38BDF8>▶ {s.stepNumber}. {s.title}</color></b>{safetyTag}");
                    sb.AppendLine($"   <color=#FBBF24>Target: {s.associatedComponentKey}</color>");
                }
                else
                {
                    sb.AppendLine($"{tag} <color={titleColor}>{s.stepNumber}. {s.title}</color>{safetyTag}");
                }
                sb.AppendLine();
            }

            stepRoadmapText.text = sb.ToString();
        }

        public void RenderStep(StepDto step, int current, int total)
        {
            if (stepCounterText != null)
            {
                string spec = string.IsNullOrEmpty(step.expectedMeasurement) ? "" : $"   |   SPEC: {step.expectedMeasurement}";
                stepCounterText.text = $"STEP {current} OF {total}   |   TARGET: {step.associatedComponentKey}{spec}";
            }

            if (stepTitleText != null)
            {
                stepTitleText.text = step.title;
            }

            if (instructionsText != null)
            {
                StringBuilder sb = new StringBuilder();
                sb.AppendLine(step.instructions);
                if (step.detailedSteps != null && step.detailedSteps.Count > 0)
                {
                    sb.AppendLine();
                    for (int i = 0; i < step.detailedSteps.Count; i++)
                    {
                        sb.AppendLine($"<color=#38BDF8>{i + 1}.</color> {step.detailedSteps[i]}");
                    }
                }
                instructionsText.text = sb.ToString();
            }

            if (dosText != null)
            {
                StringBuilder sb = new StringBuilder("<color=#4ADE80><b>DOs (Best Practices)</b></color>\n");
                if (step.dos != null)
                {
                    foreach (string d in step.dos)
                    {
                        sb.AppendLine($"• {d}");
                    }
                }
                dosText.text = sb.ToString();
            }

            if (dontsText != null)
            {
                StringBuilder sb = new StringBuilder("<color=#F87171><b>DON'Ts (Prohibited)</b></color>\n");
                if (step.donts != null)
                {
                    foreach (string d in step.donts)
                    {
                        sb.AppendLine($"• {d}");
                    }
                }
                dontsText.text = sb.ToString();
            }

            if (safetyWarningText != null)
            {
                string ppe = (step.requiredPpe != null && step.requiredPpe.Count > 0)
                    ? $"  |  PPE: {string.Join(", ", step.requiredPpe)}"
                    : "";

                safetyWarningText.text = step.isSafetyCritical
                    ? $"[SAFETY GATE] {step.safetyPrecautions}{ppe}"
                    : $"[PRECAUTION] {step.safetyPrecautions}{ppe}";
                safetyWarningText.color = step.isSafetyCritical ? new Color(1f, 0.45f, 0.45f) : new Color(0.98f, 0.75f, 0.25f);
            }
        }

        public void RenderCompleted(string procedureTitle)
        {
            if (stepCounterText != null) stepCounterText.text = "PROCEDURE COMPLETED";
            if (stepTitleText != null) stepTitleText.text = procedureTitle;
            if (instructionsText != null) instructionsText.text = "All 7 maintenance steps have been verified and synced to MongoDB.";
            if (dosText != null) dosText.text = "<color=#4ADE80><b>STATUS:</b></color> Audit trail recorded.";
            if (dontsText != null) dontsText.text = "";
            if (safetyWarningText != null)
            {
                safetyWarningText.text = "[OK] Machine status updated to OPERATIONAL.";
                safetyWarningText.color = new Color(0.35f, 0.95f, 0.55f);
            }
        }
    }
}
