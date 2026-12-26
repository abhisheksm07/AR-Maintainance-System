using System;
using System.Collections.Generic;

namespace IndusXR.Core
{
    [Serializable]
    public class LatestSessionResponse
    {
        public long launchSeq;
        public string launchToken;
        public string deepLinkUri;
        public string sessionId;
        public string machineId;
        public string procedureCode;
        public string mode;
        public string issuedAt;
    }

    [Serializable]
    public class TelemetryReadingDto
    {
        public float temperatureC;
        public float rpm;
        public float vibrationMmS;
        public float torqueNm;
        public string source;
        public string datasetRef;
        public string createdAt;
    }

    [Serializable]
    public class TelemetryFaultDto
    {
        public string _id;
        public string faultType;
        public string severity;
        public string affectedComponentKey;
        public string description;
        public bool resolved;
    }

    [Serializable]
    public class TelemetryResponse
    {
        public string machineId;
        public string scenario;
        public DatasetInfoDto datasetInfo;
        public List<TelemetryReadingDto> readings;
        public List<TelemetryFaultDto> faults;
    }
}
