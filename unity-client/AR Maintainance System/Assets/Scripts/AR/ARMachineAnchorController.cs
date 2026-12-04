using UnityEngine;
using UnityEngine.XR.ARFoundation;
using UnityEngine.XR.ARSubsystems;

namespace IndusXR.AR
{
    /// <summary>
    /// Unity AR Foundation Image Tracking controller for native Android/iOS builds.
    /// Detects the physical machine reference image marker and registers the 3D motor prefab
    /// in world space, handling tracking loss and recovery cleanly.
    /// </summary>
    [RequireComponent(typeof(ARTrackedImageManager))]
    public class ARMachineAnchorController : MonoBehaviour
    {
        public GameObject motorDigitalTwinRoot;
        public GameObject trackingLostBanner;

        private ARTrackedImageManager _imageManager;

        private void Awake()
        {
            _imageManager = GetComponent<ARTrackedImageManager>();
            if (motorDigitalTwinRoot != null) motorDigitalTwinRoot.SetActive(false);
        }

        private void OnEnable()
        {
            _imageManager.trackedImagesChanged += OnTrackedImagesChanged;
        }

        private void OnDisable()
        {
            _imageManager.trackedImagesChanged -= OnTrackedImagesChanged;
        }

        private void OnTrackedImagesChanged(ARTrackedImagesChangedEventArgs args)
        {
            foreach (ARTrackedImage tracked in args.added)
            {
                AlignModelToMarker(tracked);
            }

            foreach (ARTrackedImage tracked in args.updated)
            {
                if (tracked.trackingState == TrackingState.Tracking)
                {
                    AlignModelToMarker(tracked);
                    if (trackingLostBanner != null) trackingLostBanner.SetActive(false);
                }
                else
                {
                    if (trackingLostBanner != null) trackingLostBanner.SetActive(true);
                }
            }
        }

        private void AlignModelToMarker(ARTrackedImage tracked)
        {
            if (motorDigitalTwinRoot == null) return;
            motorDigitalTwinRoot.SetActive(true);
            motorDigitalTwinRoot.transform.SetPositionAndRotation(tracked.transform.position, tracked.transform.rotation);
        }
    }
}
