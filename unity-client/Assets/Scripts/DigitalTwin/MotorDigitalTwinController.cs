using System.Collections.Generic;
using UnityEngine;
using IndusXR.Core;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Controls 360-degree inspection, X-Ray shell transparency, Exploded-View kinematics,
    /// component highlighting, and procedural disassembly animations.
    /// </summary>
    public class MotorDigitalTwinController : MonoBehaviour
    {
        public List<MotorComponentNode> componentNodes = new List<MotorComponentNode>();
        public Animator motorAnimator;

        private float _targetExplode = 0f;
        private float _currentExplode = 0f;
        private bool _xrayEnabled = false;

        public void InitializeComponents(List<ComponentDto> dtos)
        {
            if (dtos == null) return;
            foreach (MotorComponentNode node in componentNodes)
            {
                node.metadata = dtos.Find(d => d.componentKey == node.componentKey);
            }
        }

        public void ToggleExplodedView()
        {
            _targetExplode = _targetExplode > 0.5f ? 0f : 1f;
        }

        public void ToggleXRayMode()
        {
            _xrayEnabled = !_xrayEnabled;
            foreach (MotorComponentNode node in componentNodes)
            {
                if (node.componentKey == "MotorCasing")
                {
                    node.SetXRayAlpha(_xrayEnabled ? 0.2f : 1.0f);
                }
            }
        }

        public void HighlightComponent(string componentKey)
        {
            foreach (MotorComponentNode node in componentNodes)
            {
                node.SetHighlighted(node.componentKey == componentKey);
            }
        }

        public void TriggerStepAnimation(string triggerName)
        {
            if (triggerName == "EXPLODE_INTERNAL_CORE")
            {
                _targetExplode = 1f;
            }
            else if (triggerName == "REASSEMBLE_MOTOR")
            {
                _targetExplode = 0f;
            }

            if (motorAnimator != null && !string.IsNullOrEmpty(triggerName))
            {
                motorAnimator.SetTrigger(triggerName);
            }
        }

        private void Update()
        {
            if (!Mathf.Approximately(_currentExplode, _targetExplode))
            {
                _currentExplode = Mathf.MoveTowards(_currentExplode, _targetExplode, Time.deltaTime * 2.2f);
                foreach (MotorComponentNode node in componentNodes)
                {
                    node.SetExplodedFactor(_currentExplode);
                }
            }
        }
    }
}
