using UnityEngine;
using UnityEngine.Rendering;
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
        private bool _isStepHighlighted;
        private bool _isFaultHighlighted;
        private float _currentAlpha = 1f;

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
            _isStepHighlighted = active;
            RefreshVisualState();
        }

        public void SetFaultHighlighted(bool active)
        {
            _isFaultHighlighted = active;
            RefreshVisualState();
        }

        public void SetXRayAlpha(float alpha)
        {
            _currentAlpha = alpha;
            bool transparent = alpha < 0.99f;

            foreach (Renderer r in _renderers)
            {
                Material mat = r.material;
                if (mat.HasProperty("_Surface"))
                {
                    // URP Lit transparency
                    mat.SetFloat("_Surface", transparent ? 1f : 0f);
                    mat.SetFloat("_Blend", 0f);
                    mat.SetInt("_SrcBlend", (int)(transparent ? BlendMode.SrcAlpha : BlendMode.One));
                    mat.SetInt("_DstBlend", (int)(transparent ? BlendMode.OneMinusSrcAlpha : BlendMode.Zero));
                    mat.SetInt("_ZWrite", transparent ? 0 : 1);
                    mat.renderQueue = transparent ? 3000 : -1;
                    if (transparent) mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                    else mat.DisableKeyword("_SURFACE_TYPE_TRANSPARENT");
                }
                else if (mat.HasProperty("_Mode"))
                {
                    // Built-in Standard shader transparency
                    mat.SetFloat("_Mode", transparent ? 3f : 0f);
                    mat.SetInt("_SrcBlend", (int)(transparent ? BlendMode.SrcAlpha : BlendMode.One));
                    mat.SetInt("_DstBlend", (int)(transparent ? BlendMode.OneMinusSrcAlpha : BlendMode.Zero));
                    mat.SetInt("_ZWrite", transparent ? 0 : 1);
                    mat.DisableKeyword("_ALPHATEST_ON");
                    if (transparent)
                    {
                        mat.EnableKeyword("_ALPHABLEND_ON");
                        mat.DisableKeyword("_ALPHAPREMULTIPLY_ON");
                        mat.renderQueue = 3000;
                    }
                    else
                    {
                        mat.DisableKeyword("_ALPHABLEND_ON");
                        mat.DisableKeyword("_ALPHAPREMULTIPLY_ON");
                        mat.renderQueue = -1;
                    }
                }
            }

            RefreshVisualState();
        }

        private void RefreshVisualState()
        {
            for (int i = 0; i < _renderers.Length; i++)
            {
                Color baseColor = _originalColors[i];
                if (_isFaultHighlighted)
                {
                    baseColor = new Color(0.95f, 0.15f, 0.15f);
                }
                else if (_isStepHighlighted)
                {
                    baseColor = new Color(0.95f, 0.65f, 0.12f);
                }

                baseColor.a = _currentAlpha;
                _renderers[i].material.color = baseColor;
            }
        }
    }
}
