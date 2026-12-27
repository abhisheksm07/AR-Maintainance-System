using System.Collections.Generic;
using UnityEngine;
using IndusXR.Core;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Controls 360-degree inspection, X-Ray shell transparency, Exploded-View kinematics,
    /// live RPM rotation, fault vibration, component highlighting, and procedural step animations.
    /// </summary>
    public class MotorDigitalTwinController : MonoBehaviour
    {
        public List<MotorComponentNode> componentNodes = new List<MotorComponentNode>();
        public List<Transform> rotatingParts = new List<Transform>();
        public List<Renderer> terminalLedRenderers = new List<Renderer>();
        public List<Renderer> fluxRingRenderers = new List<Renderer>();
        public List<string> outerShellKeys = new List<string>();
        public Vector3 rotationAxis = Vector3.up;
        public bool isGlbModel = false;
        public Animator motorAnimator;

        private float _targetExplode = 0f;
        private float _currentExplode = 0f;
        private bool _xrayEnabled = false;
        public bool IsXRayEnabled => _xrayEnabled;
        private float _liveRpm = 1480f;
        private float _targetRpmScale = 1f;
        private float _currentRpmScale = 1f;
        private string _activeTrigger = "";
        private bool _hasActiveFault = false;
        private bool _isLotoIsolated = false;
        private string _visualFaultMode = "RUNNING";
        private Vector3 _baseRootPosition;

        private void Awake()
        {
            _baseRootPosition = transform.position;
        }

        public void InitializeComponents(List<ComponentDto> dtos)
        {
            if (dtos == null) return;
            foreach (MotorComponentNode node in componentNodes)
            {
                node.metadata = dtos.Find(d => d.componentKey == node.componentKey);
            }
        }

        public void SetLiveRpm(float rpm)
        {
            _liveRpm = Mathf.Max(0f, rpm);
        }

        public void ToggleExplodedView()
        {
            _targetExplode = _targetExplode > 0.5f ? 0f : 1f;
        }

        public void SetExplodedState(bool exploded)
        {
            _targetExplode = exploded ? 1f : 0f;
        }

        public void SetLotoIsolatedState(bool isolated)
        {
            _isLotoIsolated = isolated;
            _targetRpmScale = isolated ? 0f : 1f;

            Color ledColor = isolated ? new Color(1f, 0.55f, 0f) : new Color(0.15f, 0.85f, 0.35f); // Amber vs Green
            foreach (var r in terminalLedRenderers)
            {
                if (r != null)
                {
                    r.material.color = ledColor;
                    if (r.material.HasProperty("_EmissionColor"))
                    {
                        r.material.EnableKeyword("_EMISSION");
                        r.material.SetColor("_EmissionColor", ledColor * 2f);
                    }
                }
            }

            float fluxAlpha = isolated ? 0.05f : 0.6f;
            foreach (var r in fluxRingRenderers)
            {
                if (r != null)
                {
                    Color c = r.material.color;
                    c.a = fluxAlpha;
                    r.material.color = c;
                }
            }
        }

        public void ApplyStepRepairVisuals(string componentKey)
        {
            foreach (MotorComponentNode node in componentNodes)
            {
                if (node != null && node.componentKey == componentKey)
                {
                    node.SetRepairedVisual();
                }
            }
        }

        public void ToggleXRayMode()
        {
            SetXRay(!_xrayEnabled);
        }

        public void SetXRay(bool enabled)
        {
            _xrayEnabled = enabled;
            bool hasExplicitOuterKeys = outerShellKeys != null && outerShellKeys.Count > 0;
            foreach (MotorComponentNode node in componentNodes)
            {
                if (node == null) continue;
                bool isShell = node.isOuterShell ||
                    (hasExplicitOuterKeys && outerShellKeys.Contains(node.componentKey)) ||
                    (!hasExplicitOuterKeys && (
                        node.componentKey == "MotorCasing" ||
                        node.componentKey == "VoluteCasing" ||
                        node.componentKey == "AirendHousing" ||
                        node.componentKey == "GearboxHousing"
                    ));

                if (isShell)
                {
                    node.SetXRayAlpha(_xrayEnabled ? 0.22f : 1.0f);
                }
            }
        }

        public void HighlightComponent(string componentKey)
        {
            foreach (MotorComponentNode node in componentNodes)
            {
                node.SetHighlighted(!string.IsNullOrEmpty(componentKey) && node.componentKey == componentKey);
            }
        }

        public void SetFaultedComponents(List<string> componentKeys)
        {
            _hasActiveFault = componentKeys != null && componentKeys.Count > 0;
            foreach (MotorComponentNode node in componentNodes)
            {
                bool faulted = componentKeys != null && componentKeys.Contains(node.componentKey);
                node.SetFaultHighlighted(faulted);
            }
        }

        /// <summary>
        /// Mirrors the Web viewer's normalized machine fault/animation state enum.
        /// </summary>
        public void SetMachineVisualState(string faultMode, string targetComponentKey = "")
        {
            _visualFaultMode = string.IsNullOrEmpty(faultMode) ? "RUNNING" : faultMode.Trim().ToUpperInvariant();
            if (_visualFaultMode == "FAILED" || _visualFaultMode == "START_FAILURE")
            {
                _targetRpmScale = 0f;
            }
            else if (_visualFaultMode == "OVERLOAD" || _visualFaultMode == "MECHANICAL_OVERLOAD" || _visualFaultMode == "LOW_PERFORMANCE")
            {
                _targetRpmScale = 0.5f;
            }
            else if (!_isLotoIsolated)
            {
                _targetRpmScale = 1f;
            }

            if (!string.IsNullOrEmpty(targetComponentKey))
            {
                SetFaultedComponents(_visualFaultMode == "RUNNING" ? new List<string>() : new List<string> { targetComponentKey });
            }
        }

        public void TriggerStepAnimation(string triggerName)
        {
            _activeTrigger = triggerName ?? "";

            switch (_activeTrigger)
            {
                case "OPEN_TERMINAL_BOX":
                    _targetExplode = 0f;
                    _targetRpmScale = 0f; // LOTO power isolated
                    SetXRay(false);
                    break;
                case "HIGHLIGHT_COOLING_FAN":
                    _targetExplode = 0f;
                    _targetRpmScale = 0f;
                    SetXRay(false);
                    break;
                case "REMOVE_COOLING_FAN":
                    _targetExplode = 0f;
                    _targetRpmScale = 0f;
                    SetXRay(false);
                    break;
                case "EXPLODE_INTERNAL_CORE":
                    _targetExplode = 1f;
                    _targetRpmScale = 0f;
                    SetXRay(true);
                    break;
                case "CLEAN_AND_REPLACE_FAN":
                    _targetExplode = 0.45f;
                    _targetRpmScale = 0f;
                    SetXRay(false);
                    break;
                case "REASSEMBLE_MOTOR":
                    _targetExplode = 0f;
                    _targetRpmScale = 0.25f; // Manual hand-spin verification
                    SetXRay(false);
                    break;
                case "RUN_NOMINAL_TEST":
                    _targetExplode = 0f;
                    _targetRpmScale = 1f;
                    SetXRay(false);
                    break;
                default:
                    _targetRpmScale = 1f;
                    break;
            }

            if (motorAnimator != null && !string.IsNullOrEmpty(triggerName))
            {
                motorAnimator.SetTrigger(triggerName);
            }
        }

        private void Update()
        {
            // Smooth exploded view interpolation
            _currentExplode = Mathf.MoveTowards(_currentExplode, _targetExplode, Time.deltaTime * 2.2f);
            foreach (MotorComponentNode node in componentNodes)
            {
                float factor = _currentExplode;

                // Per-step procedural offsets on top of exploded view
                if (_activeTrigger == "OPEN_TERMINAL_BOX" && node.componentKey == "TerminalBox")
                {
                    factor = Mathf.Max(factor, 0.35f);
                }
                else if (_activeTrigger == "REMOVE_COOLING_FAN" && node.componentKey == "CoolingFan")
                {
                    factor = Mathf.Max(factor, 0.75f);
                }

                node.SetExplodedFactor(factor);
            }

            // Smooth RPM spin-up / spin-down
            _currentRpmScale = Mathf.MoveTowards(_currentRpmScale, _targetRpmScale, Time.deltaTime * 1.5f);
            float effectiveRpm = _liveRpm * _currentRpmScale;
            if (effectiveRpm > 0.1f && rotatingParts != null)
            {
                Vector3 axis = rotationAxis.sqrMagnitude > 0.001f ? rotationAxis.normalized : Vector3.up;
                float degreesPerSecond = (effectiveRpm / 60f) * 360f * 0.15f;
                foreach (Transform part in rotatingParts)
                {
                    if (part != null)
                    {
                        part.Rotate(axis, degreesPerSecond * Time.deltaTime, Space.Self);
                    }
                }
            }

            // Fault vibration shake scaled by active fault mode when not LOTO-isolated
            if (_hasActiveFault && !_isLotoIsolated && _visualFaultMode != "RUNNING")
            {
                float amp = (_visualFaultMode == "EXCESSIVE_VIBRATION" || _visualFaultMode == "BEARING_WEAR") ? 0.024f : 0.012f;
                float shakeX = Mathf.Sin(Time.time * 48f) * amp;
                float shakeY = Mathf.Cos(Time.time * 55f) * (amp * 0.85f);
                transform.position = _baseRootPosition + new Vector3(shakeX, shakeY, 0f);
            }
            else
            {
                transform.position = Vector3.Lerp(transform.position, _baseRootPosition, Time.deltaTime * 10f);
            }
        }
    }
}
