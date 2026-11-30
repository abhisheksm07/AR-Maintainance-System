using UnityEngine;
using IndusXR.Core;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Attached to each of the 7 sub-component GameObjects of the Electric Induction Motor
    /// (MotorCasing, Stator, Rotor, Shaft, Bearings, CoolingFan, TerminalBox).
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class MotorComponentNode : MonoBehaviour
    {
        public string componentKey;
        public Vector3 explodedOffset = Vector3.zero;

        [HideInInspector] public ComponentDto metadata;
        private Vector3 _assembledLocalPosition;
        private Renderer[] _renderers;
        private Color[] _originalColors;

        private void Awake()
        {
            _assembledLocalPosition = transform.localPosition;
            _renderers = GetComponentsInChildren<Renderer>();
            _originalColors = new Color[_renderers.Length];
            for (int i = 0; i < _renderers.Length; i++)
            {
                _originalColors[i] = _renderers[i].material.color;
            }
        }

        public void SetExplodedFactor(float t)
        {
            transform.localPosition = Vector3.Lerp(_assembledLocalPosition, _assembledLocalPosition + explodedOffset, t);
        }

        public void SetHighlighted(bool active)
        {
            for (int i = 0; i < _renderers.Length; i++)
            {
                _renderers[i].material.color = active ? new Color(0.95f, 0.25f, 0.25f) : _originalColors[i];
            }
        }

        public void SetXRayAlpha(float alpha)
        {
            foreach (Renderer r in _renderers)
            {
                Color c = r.material.color;
                c.a = alpha;
                r.material.color = c;
            }
        }
    }
}
