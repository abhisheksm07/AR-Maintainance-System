using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using IndusXR.DigitalTwin;

namespace IndusXR.VR
{
    /// <summary>
    /// Enables VR hand/controller grabbing and snap-back reassembly validation via XR Interaction Toolkit.
    /// </summary>
    [RequireComponent(typeof(XRGrabInteractable))]
    public class VRTrainingGrabValidator : MonoBehaviour
    {
        public MotorComponentNode componentNode;
        public float snapToleranceMeters = 0.15f;

        private XRGrabInteractable _grabInteractable;
        private Vector3 _targetSocketPosition;
        private Quaternion _targetSocketRotation;

        private void Awake()
        {
            _grabInteractable = GetComponent<XRGrabInteractable>();
            _targetSocketPosition = transform.localPosition;
            _targetSocketRotation = transform.localRotation;
        }

        private void OnEnable()
        {
            _grabInteractable.selectExited.AddListener(OnReleased);
        }

        private void OnDisable()
        {
            _grabInteractable.selectExited.RemoveListener(OnReleased);
        }

        private void OnReleased(SelectExitEventArgs args)
        {
            float dist = Vector3.Distance(transform.localPosition, _targetSocketPosition);
            if (dist <= snapToleranceMeters)
            {
                transform.localPosition = _targetSocketPosition;
                transform.localRotation = _targetSocketRotation;
                Debug.Log($"[VR Training] {componentNode.componentKey} properly seated!");
            }
        }
    }
}
