using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using IndusXR.Core;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Attached to each sub-component GameObject of any IndusXR digital twin machine.
    /// Supports URP Lit (_BaseColor), glTFast (baseColorFactor), and Standard (_Color) materials,
    /// including multi-material renderers.
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class MotorComponentNode : MonoBehaviour
    {
        public string componentKey;
        public Vector3 explodedOffset = Vector3.zero;
        public bool isOuterShell = false;

        [HideInInspector] public ComponentDto metadata;

        private Vector3 _assembledLocalPosition;
        private readonly List<Material> _materials = new List<Material>();
        private readonly List<Color> _originalColors = new List<Color>();
        private bool _initialized = false;
        private bool _isStepHighlighted;
        private bool _isFaultHighlighted;
        private float _currentAlpha = 1f;

        private void Awake()
        {
            EnsureInitialized();
        }

        private void EnsureInitialized()
        {
            if (_initialized) return;
            _initialized = true;

            _assembledLocalPosition = transform.localPosition;
            _materials.Clear();
            _originalColors.Clear();

            Renderer[] renderers = GetComponentsInChildren<Renderer>(true);
            foreach (Renderer r in renderers)
            {
                if (r == null) continue;
                Material[] mats = r.materials; // Instanced per renderer so highlights don't bleed
                foreach (Material m in mats)
                {
                    if (m == null) continue;
                    _materials.Add(m);
                    _originalColors.Add(GetMaterialColor(m));
                }
            }
        }

        private static Color GetMaterialColor(Material mat)
        {
            if (mat.HasProperty("baseColorFactor")) return mat.GetColor("baseColorFactor");
            if (mat.HasProperty("_BaseColor")) return mat.GetColor("_BaseColor");
            if (mat.HasProperty("_Color")) return mat.GetColor("_Color");
            return Color.white;
        }

        private static void SetMaterialColor(Material mat, Color color)
        {
            if (mat.HasProperty("baseColorFactor")) mat.SetColor("baseColorFactor", color);
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", color);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", color);
        }

        public void SetExplodedFactor(float t)
        {
            EnsureInitialized();
            transform.localPosition = Vector3.Lerp(_assembledLocalPosition, _assembledLocalPosition + explodedOffset, t);
        }

        public void SetHighlighted(bool active)
        {
            EnsureInitialized();
            _isStepHighlighted = active;
            RefreshVisualState();
        }

        public void SetFaultHighlighted(bool active)
        {
            EnsureInitialized();
            _isFaultHighlighted = active;
            RefreshVisualState();
        }

        public void SetXRayAlpha(float alpha)
        {
            EnsureInitialized();
            _currentAlpha = alpha;
            bool transparent = alpha < 0.99f;

            foreach (Material mat in _materials)
            {
                if (mat == null) continue;
                if (mat.HasProperty("_Surface"))
                {
                    // URP Lit / glTFast URP ShaderGraph transparency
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

        public void SetRepairedVisual()
        {
            EnsureInitialized();
            _isFaultHighlighted = false;
            Color repairedColor = new Color(0.13f, 0.85f, 0.65f, _currentAlpha);
            foreach (Material mat in _materials)
            {
                if (mat == null) continue;
                SetMaterialColor(mat, repairedColor);
                if (mat.HasProperty("_EmissionColor"))
                {
                    mat.EnableKeyword("_EMISSION");
                    mat.SetColor("_EmissionColor", repairedColor * 1.2f);
                }
            }
        }

        private void RefreshVisualState()
        {
            for (int i = 0; i < _materials.Count; i++)
            {
                Material mat = _materials[i];
                if (mat == null) continue;

                Color color = _originalColors[i];
                if (_isFaultHighlighted)
                {
                    color = new Color(0.95f, 0.18f, 0.18f);
                }
                else if (_isStepHighlighted)
                {
                    color = new Color(0.95f, 0.65f, 0.12f);
                }
                else if (_currentAlpha < 0.99f)
                {
                    // Holographic cyan glass tint for X-Rayed outer shells
                    color = Color.Lerp(color, new Color(0.18f, 0.72f, 0.96f), 0.55f);
                }

                color.a = _currentAlpha;
                SetMaterialColor(mat, color);
            }
        }
    }
}
