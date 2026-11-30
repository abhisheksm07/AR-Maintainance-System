using UnityEngine;
using TMPro;
using IndusXR.Core;

namespace IndusXR.UI
{
    public class MaintenanceHUDController : MonoBehaviour
    {
        public TextMeshProUGUI stepCounterText;
        public TextMeshProUGUI stepTitleText;
        public TextMeshProUGUI instructionsText;
        public TextMeshProUGUI safetyWarningText;

        public void RenderStep(StepDto step, int current, int total)
        {
            if (stepCounterText != null) stepCounterText.text = $"STEP {current} OF {total}";
            if (stepTitleText != null) stepTitleText.text = step.title;
            if (instructionsText != null) instructionsText.text = step.instructions;
            if (safetyWarningText != null)
            {
                safetyWarningText.text = step.isSafetyCritical
                    ? $"[SAFETY GATE] {step.safetyPrecautions}"
                    : step.safetyPrecautions;
            }
        }
    }
}
