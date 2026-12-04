using UnityEngine;
using UnityEngine.EventSystems;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Desktop 360-degree camera orbit, zoom, and pan controller for testing without VR/AR hardware.
    /// </summary>
    public class OrbitCameraRig : MonoBehaviour
    {
        public Transform target;
        public float distance = 3.2f;
        public float orbitSpeed = 140f;
        public float zoomSpeed = 2.5f;

        private float _yaw = 35f;
        private float _pitch = 22f;

        private void LateUpdate()
        {
            if (target == null) return;

            bool pointerOverUI = EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
            if (!pointerOverUI && Input.GetMouseButton(0))
            {
                _yaw += Input.GetAxis("Mouse X") * orbitSpeed * Time.deltaTime;
                _pitch -= Input.GetAxis("Mouse Y") * orbitSpeed * Time.deltaTime;
                _pitch = Mathf.Clamp(_pitch, -20f, 80f);
            }

            float scroll = Input.GetAxis("Mouse ScrollWheel");
            distance = Mathf.Clamp(distance - scroll * zoomSpeed, 1.2f, 7.5f);

            Quaternion rot = Quaternion.Euler(_pitch, _yaw, 0f);
            transform.position = target.position - (rot * Vector3.forward * distance);
            transform.LookAt(target.position);
        }
    }
}
