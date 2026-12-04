using System;
using System.Collections.Generic;

namespace IndusXR.Core
{
    [Serializable]
    public class BootstrapResponse
    {
        public string sessionId;
        public string mode; // DIGITAL_TWIN | AR | VR
        public string technicianName;
        public MachineDto machine;
        public ProcedureDto procedure;
        public List<FaultDto> openFaults;
    }

    [Serializable]
    public class MachineDto
    {
        public string machineId;
        public string name;
        public string category;
        public string modelNumber;
        public string status;
        public List<ComponentDto> components;
    }

    [Serializable]
    public class ComponentDto
    {
        public string componentKey;
        public string name;
        public string partNumber;
        public string material;
        public string description;
        public string normalOperatingRange;
    }

    [Serializable]
    public class ProcedureDto
    {
        public string procedureCode;
        public string title;
        public int estimatedMinutes;
        public List<string> requiredTools;
        public List<StepDto> steps;
    }

    [Serializable]
    public class StepDto
    {
        public int stepNumber;
        public string title;
        public string instructions;
        public List<string> detailedSteps;
        public List<string> dos;
        public List<string> donts;
        public List<string> requiredPpe;
        public string expectedMeasurement;
        public string safetyPrecautions;
        public bool isSafetyCritical;
        public string associatedComponentKey;
        public string animationTrigger;
    }

    [Serializable]
    public class FaultDto
    {
        public string faultType;
        public string severity;
        public string affectedComponentKey;
    }
}
