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
        public SessionDto session;
        public List<TroubleshootGuideDto> troubleshootGuides;
        public DatasetInfoDto datasetInfo;
    }

    [Serializable]
    public class SessionDto
    {
        public string _id;
        public string machineId;
        public string procedureCode;
        public string status;
        public List<CompletedStepDto> completedSteps;
    }

    [Serializable]
    public class CompletedStepDto
    {
        public int stepNumber;
        public string completedAt;
        public bool safetyVerified;
    }

    [Serializable]
    public class TroubleshootGuideDto
    {
        public string guideCode;
        public string machineId;
        public string faultType;
        public string severity;
        public string title;
        public string summary;
        public List<string> symptoms;
        public List<string> quickChecks;
        public List<string> immediateFixes;
        public string affectedComponentKey;
        public bool openInXray;
        public bool openExploded;
        public string safetyWarning;
        public int estimatedMinutes;
        public string whenToEscalate;
        public string recommendedProcedureCode;
    }

    [Serializable]
    public class DatasetInfoDto
    {
        public string source;
        public string datasetName;
        public string datasetUrl;
        public string provenanceNote;
        public string importedAt;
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
