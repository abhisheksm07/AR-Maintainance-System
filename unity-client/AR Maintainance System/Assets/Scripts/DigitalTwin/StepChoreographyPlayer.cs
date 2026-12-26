using System;
using System.Collections.Generic;
using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.UI;

namespace IndusXR.DigitalTwin
{
    /// <summary>
    /// Unity parity player for Assets/Resources/IndusXR/step_choreography.json.
    /// Auto-plays multi-beat guided maintenance timelines once per step and holds at the final pose.
    /// Safe to attach anywhere in SampleScene (auto-found by IndusXRBootstrapper).
    /// </summary>
    public class StepChoreographyPlayer : MonoBehaviour
    {
        public MotorDigitalTwinController motorController;
        public Text beatCaptionText;
        public float playbackSpeed = 1f;

        [Serializable] private class ChoreoRoot { public List<ChoreoMachine> machines; }
        [Serializable] private class ChoreoMachine { public string machineId; public List<ChoreoStep> steps; }
        [Serializable] private class ChoreoStep { public int stepNumber; public float durationSec = 5f; public List<ChoreoBeat> beats; }
        [Serializable] private class ChoreoMove { public string match; public float ox; public float oy; public float oz; public bool spin; }
        [Serializable] private class ChoreoBeat
        {
            public string caption;
            public float tStart;
            public float tEnd;
            public bool xray;
            public bool explode;
            public bool runTest;
            public string propType;
            public string propAction;
            public string propTarget;
            public string arrowKind;
            public string arrowTarget;
            public List<ChoreoMove> meshMoves;
        }

        private ChoreoRoot _data;
        private ChoreoStep _activeStep;
        private float _progress = 0f;
        private bool _playing = false;
        private int _lastBeatIdx = -1;

        private void Awake()
        {
            TextAsset asset = Resources.Load<TextAsset>("IndusXR/step_choreography");
            if (asset != null)
            {
                _data = JsonConvert.DeserializeObject<ChoreoRoot>(asset.text);
            }
        }

        public void PlayStep(string machineId, int stepNumber)
        {
            _activeStep = FindStep(machineId, stepNumber);
            _progress = 0f;
            _lastBeatIdx = -1;
            _playing = _activeStep != null && _activeStep.beats != null && _activeStep.beats.Count > 0;
        }

        public void Play() { if (_activeStep != null) _playing = true; }
        public void Pause() { _playing = false; }
        public void Replay() { _progress = 0f; _lastBeatIdx = -1; if (_activeStep != null) _playing = true; }
        public void SetSpeed(float speed) { playbackSpeed = Mathf.Clamp(speed, 0.25f, 3f); }
        public void Seek(float t) { _progress = Mathf.Clamp01(t); _playing = false; _lastBeatIdx = -1; }

        private ChoreoStep FindStep(string machineId, int stepNumber)
        {
            if (_data?.machines == null) return null;
            foreach (ChoreoMachine m in _data.machines)
            {
                if (!string.Equals(m.machineId, machineId, StringComparison.OrdinalIgnoreCase)) continue;
                foreach (ChoreoStep s in m.steps)
                {
                    if (s.stepNumber == stepNumber) return s;
                }
            }
            return null;
        }

        private void Update()
        {
            if (_activeStep?.beats == null || _activeStep.beats.Count == 0) return;

            if (_playing)
            {
                float dur = Mathf.Max(1.5f, _activeStep.durationSec);
                _progress = Mathf.Min(1f, _progress + (Time.deltaTime * playbackSpeed) / dur);
                if (_progress >= 1f) _playing = false;
            }

            int beatIdx = _activeStep.beats.Count - 1;
            for (int i = 0; i < _activeStep.beats.Count; i++)
            {
                ChoreoBeat b = _activeStep.beats[i];
                if (_progress >= b.tStart && _progress < b.tEnd)
                {
                    beatIdx = i;
                    break;
                }
            }

            ChoreoBeat active = _activeStep.beats[beatIdx];
            if (beatIdx != _lastBeatIdx)
            {
                _lastBeatIdx = beatIdx;
                if (beatCaptionText != null)
                {
                    string propTag = string.IsNullOrEmpty(active.propType) ? "" : $" [{active.propType}]";
                    beatCaptionText.text = $"Beat {beatIdx + 1}/{_activeStep.beats.Count}: {active.caption}{propTag}";
                }

                if (motorController != null)
                {
                    if (active.xray) motorController.SetXRay(true);
                    if (active.explode) motorController.SetExplodedState(true);
                    if (active.runTest)
                    {
                        motorController.SetXRay(false);
                        motorController.SetExplodedState(false);
                        motorController.SetLotoIsolatedState(false);
                    }
                    if (!string.IsNullOrEmpty(active.propTarget))
                    {
                        motorController.HighlightComponent(active.propTarget);
                    }
                }
            }
        }
    }
}
