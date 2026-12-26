#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Newtonsoft.Json;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using IndusXR.Core;
using IndusXR.DigitalTwin;

/// <summary>
/// One-click Unity Editor builder that converts all 10 synced Engine-X GLB models
/// (Assets/Models/*.glb) + Resources/IndusXR/machines_manifest.json into:
///   - Normalized, collider-fitted prefabs in Assets/Prefabs/<unityPrefabKey>.prefab
///   - A clean MachineTwins parent in the active scene with all 10 machines (MACHINE-001 active)
///   - Full machineTwins wiring on IndusXRBootstrapper, LiveTelemetrySync, ComponentInspectorController, OrbitCameraRig
/// </summary>
public static class IndusXRFleetSync
{
    private const string ManifestResourcePath = "IndusXR/machines_manifest";
    private const string PrefabsFolder = "Assets/Prefabs";
    private const float TargetMaxExtent = 2.2f;
    private const float FloorY = -0.8f;

    [Serializable]
    private class ManifestRoot
    {
        public string generatedAt;
        public int machineCount;
        public List<ManifestMachine> machines;
    }

    [Serializable]
    private class ManifestMachine
    {
        public string machineId;
        public string name;
        public string unityPrefabKey;
        public string modelFileName;
        public string modelAssetPath;
        public float ratedRpm;
        public string spinAxis;
        public List<string> outerShellKeys;
        public List<ManifestVector> explodeVectors;
        public List<ComponentDto> components;
        public List<ManifestMeshMapping> meshMappings;
    }

    [Serializable]
    private class ManifestVector
    {
        public string componentKey;
        public float x;
        public float y;
        public float z;
    }

    [Serializable]
    private class ManifestMeshMapping
    {
        public string rawName;
        public string componentKey;
        public bool isOuterShell;
        public bool isAnchor;
        public string spinGroup;
        public float spinSpeed;
    }

    [MenuItem("IndusXR/Sync All 10 Machines (GLB -> Prefabs + Scene)")]
    public static void SyncAllMachines()
    {
        TextAsset manifestAsset = Resources.Load<TextAsset>(ManifestResourcePath);
        if (manifestAsset == null)
        {
            EditorUtility.DisplayDialog(
                "IndusXR Fleet Sync",
                "machines_manifest.json not found at Assets/Resources/IndusXR/machines_manifest.json.\n\nRun: node scripts/sync-machines-to-unity.mjs",
                "OK"
            );
            return;
        }

        ManifestRoot manifest = JsonConvert.DeserializeObject<ManifestRoot>(manifestAsset.text);
        if (manifest?.machines == null || manifest.machines.Count == 0)
        {
            Debug.LogError("[IndusXR FleetSync] Manifest is empty or malformed.");
            return;
        }

        AssetDatabase.Refresh();

        // Check that glTFast has imported all GLBs as GameObject prefabs
        List<string> missingImports = new List<string>();
        foreach (ManifestMachine m in manifest.machines)
        {
            GameObject glbAsset = AssetDatabase.LoadAssetAtPath<GameObject>(m.modelAssetPath);
            if (glbAsset == null)
            {
                missingImports.Add($"{m.machineId} ({m.modelAssetPath})");
            }
        }

        if (missingImports.Count > 0)
        {
            string msg =
                $"Unity has not imported {missingImports.Count}/{manifest.machines.Count} GLB model(s) as GameObjects yet:\n\n" +
                string.Join("\n", missingImports.Take(6)) +
                (missingImports.Count > 6 ? $"\n...and {missingImports.Count - 6} more." : "") +
                "\n\nWait for Unity Package Manager to finish installing com.unity.cloud.gltfast (and reimporting Assets/Models), then click this menu item again.";
            Debug.LogWarning("[IndusXR FleetSync] " + msg);
            EditorUtility.DisplayDialog("IndusXR Fleet Sync — Waiting for glTFast Import", msg, "OK");
            return;
        }

        if (!Directory.Exists(PrefabsFolder))
        {
            Directory.CreateDirectory(PrefabsFolder);
            AssetDatabase.Refresh();
        }

        // Remove legacy standalone ElectricInductionMotor if present so we don't duplicate MACHINE-001
        GameObject legacyMotor = GameObject.Find("ElectricInductionMotor");
        if (legacyMotor != null && legacyMotor.transform.parent == null)
        {
            UnityEngine.Object.DestroyImmediate(legacyMotor);
        }

        // Rebuild MachineTwins container
        GameObject twinsRoot = GameObject.Find("MachineTwins");
        if (twinsRoot != null)
        {
            UnityEngine.Object.DestroyImmediate(twinsRoot);
        }
        twinsRoot = new GameObject("MachineTwins");
        twinsRoot.transform.position = Vector3.zero;

        IndusXRBootstrapper bootstrapper = UnityEngine.Object.FindFirstObjectByType<IndusXRBootstrapper>();
        LiveTelemetrySync telemetrySync = UnityEngine.Object.FindFirstObjectByType<LiveTelemetrySync>();
        ComponentInspectorController inspectorCtrl = UnityEngine.Object.FindFirstObjectByType<ComponentInspectorController>();
        OrbitCameraRig orbitRig = Camera.main != null ? Camera.main.GetComponent<OrbitCameraRig>() : null;

        List<IndusXRBootstrapper.MachineTwinEntry> twinEntries = new List<IndusXRBootstrapper.MachineTwinEntry>();
        MotorDigitalTwinController firstController = null;
        int builtCount = 0;

        try
        {
            for (int i = 0; i < manifest.machines.Count; i++)
            {
                ManifestMachine m = manifest.machines[i];
                EditorUtility.DisplayProgressBar(
                    "IndusXR Fleet Sync",
                    $"Building {m.machineId} ({m.unityPrefabKey})...",
                    (float)i / manifest.machines.Count
                );

                GameObject prefabAsset = BuildMachinePrefab(m);
                if (prefabAsset == null) continue;

                GameObject sceneInstance = (GameObject)PrefabUtility.InstantiatePrefab(prefabAsset, twinsRoot.transform);
                sceneInstance.name = m.unityPrefabKey;
                sceneInstance.transform.localPosition = Vector3.zero;
                sceneInstance.transform.localRotation = Quaternion.identity;

                bool isFirst = (m.machineId == "MACHINE-001" || firstController == null);
                sceneInstance.SetActive(isFirst);

                MotorDigitalTwinController ctrl = sceneInstance.GetComponent<MotorDigitalTwinController>();
                if (ctrl != null)
                {
                    twinEntries.Add(new IndusXRBootstrapper.MachineTwinEntry
                    {
                        machineId = m.machineId,
                        controller = ctrl
                    });

                    if (isFirst)
                    {
                        firstController = ctrl;
                    }
                }

                builtCount++;
            }
        }
        finally
        {
            EditorUtility.ClearProgressBar();
        }

        if (bootstrapper != null)
        {
            bootstrapper.machineTwins = twinEntries;
            bootstrapper.motorController = firstController;
            bootstrapper.componentInspector = inspectorCtrl;
            bootstrapper.orbitCameraRig = orbitRig;
            EditorUtility.SetDirty(bootstrapper);
        }

        if (telemetrySync != null && firstController != null)
        {
            telemetrySync.motorController = firstController;
            EditorUtility.SetDirty(telemetrySync);
        }

        if (inspectorCtrl != null && firstController != null)
        {
            inspectorCtrl.motorController = firstController;
            EditorUtility.SetDirty(inspectorCtrl);
        }

        if (orbitRig != null && firstController != null)
        {
            orbitRig.target = firstController.transform;
            EditorUtility.SetDirty(orbitRig);
        }

        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
        EditorSceneManager.SaveOpenScenes();
        AssetDatabase.SaveAssets();

        string summary = $"Synced {builtCount}/{manifest.machines.Count} real Engine-X GLB machines into Assets/Prefabs/ and wired SampleScene machineTwins!";
        Debug.Log("[IndusXR FleetSync] " + summary);
        EditorUtility.DisplayDialog("IndusXR Fleet Sync Complete", summary, "OK");
    }

    private static GameObject BuildMachinePrefab(ManifestMachine m)
    {
        GameObject glbAsset = AssetDatabase.LoadAssetAtPath<GameObject>(m.modelAssetPath);
        if (glbAsset == null) return null;

        GameObject root = new GameObject(m.unityPrefabKey);
        MotorDigitalTwinController twinCtrl = root.AddComponent<MotorDigitalTwinController>();
        twinCtrl.isGlbModel = true;
        twinCtrl.rotationAxis = string.Equals(m.spinAxis, "z", StringComparison.OrdinalIgnoreCase)
            ? Vector3.forward
            : Vector3.right;
        twinCtrl.outerShellKeys = m.outerShellKeys != null ? new List<string>(m.outerShellKeys) : new List<string>();

        // Instantiate raw GLB model temporarily inside root
        GameObject rawModel = (GameObject)UnityEngine.Object.Instantiate(glbAsset, root.transform, false);
        rawModel.name = "RawGLB";

        // Normalize scale and center so every machine matches the camera & AR anchor consistently
        Bounds rawBounds = ComputeCombinedBounds(rawModel);
        if (rawBounds.size.sqrMagnitude > 0.0001f)
        {
            float maxDim = Mathf.Max(rawBounds.size.x, Mathf.Max(rawBounds.size.y, rawBounds.size.z));
            float scale = maxDim > 0.0001f ? (TargetMaxExtent / maxDim) : 1f;
            rawModel.transform.localScale = Vector3.one * scale;

            Bounds scaledBounds = ComputeCombinedBounds(rawModel);
            Vector3 offset = new Vector3(
                -scaledBounds.center.x,
                FloorY - scaledBounds.min.y,
                -scaledBounds.center.z
            );
            rawModel.transform.position += offset;
        }

        // Lookup tables from manifest
        Dictionary<string, Vector3> explodeMap = new Dictionary<string, Vector3>(StringComparer.OrdinalIgnoreCase);
        if (m.explodeVectors != null)
        {
            foreach (ManifestVector v in m.explodeVectors)
            {
                explodeMap[v.componentKey] = new Vector3(v.x, v.y, v.z);
            }
        }

        Dictionary<string, ManifestMeshMapping> meshMap = new Dictionary<string, ManifestMeshMapping>(StringComparer.OrdinalIgnoreCase);
        if (m.meshMappings != null)
        {
            foreach (ManifestMeshMapping mm in m.meshMappings)
            {
                if (!string.IsNullOrEmpty(mm.rawName) && !meshMap.ContainsKey(mm.rawName))
                {
                    meshMap[mm.rawName] = mm;
                }
            }
        }

        // Create BaseStand container for anchor meshes
        GameObject anchorRoot = new GameObject("BaseStand");
        anchorRoot.transform.SetParent(root.transform, false);

        // Create one component node GameObject per catalog componentKey
        string fallbackKey = (m.components != null && m.components.Count > 0) ? m.components[0].componentKey : "MotorCasing";
        Dictionary<string, MotorComponentNode> nodeMap = new Dictionary<string, MotorComponentNode>(StringComparer.OrdinalIgnoreCase);
        if (m.components != null)
        {
            foreach (ComponentDto c in m.components)
            {
                GameObject partObj = new GameObject(c.componentKey);
                partObj.transform.SetParent(root.transform, false);
                partObj.AddComponent<BoxCollider>();
                MotorComponentNode node = partObj.AddComponent<MotorComponentNode>();
                node.componentKey = c.componentKey;
                node.explodedOffset = explodeMap.TryGetValue(c.componentKey, out Vector3 ev) ? ev : Vector3.zero;
                node.isOuterShell = twinCtrl.outerShellKeys.Contains(c.componentKey);
                nodeMap[c.componentKey] = node;
                twinCtrl.componentNodes.Add(node);
            }
        }

        // Collect all renderers first before reparenting so iteration never mutates mid-loop
        MeshRenderer[] renderers = rawModel.GetComponentsInChildren<MeshRenderer>(true);
        Dictionary<string, List<Transform>> spinGroupMembers = new Dictionary<string, List<Transform>>(StringComparer.OrdinalIgnoreCase);
        Dictionary<string, MotorComponentNode> spinGroupOwner = new Dictionary<string, MotorComponentNode>(StringComparer.OrdinalIgnoreCase);

        foreach (MeshRenderer mr in renderers)
        {
            if (mr == null) continue;
            ManifestMeshMapping mapping = FindMappingForTransform(mr.transform, meshMap);

            if (mapping != null && mapping.isAnchor)
            {
                mr.transform.SetParent(anchorRoot.transform, true);
                continue;
            }

            string targetKey = (mapping != null && !string.IsNullOrEmpty(mapping.componentKey))
                ? mapping.componentKey
                : fallbackKey;

            if (!nodeMap.TryGetValue(targetKey, out MotorComponentNode targetNode))
            {
                targetNode = nodeMap[fallbackKey];
            }

            mr.transform.SetParent(targetNode.transform, true);

            if (mapping != null && !string.IsNullOrEmpty(mapping.spinGroup))
            {
                string groupKey = $"{targetNode.componentKey}::{mapping.spinGroup}";
                if (!spinGroupMembers.TryGetValue(groupKey, out List<Transform> list))
                {
                    list = new List<Transform>();
                    spinGroupMembers[groupKey] = list;
                    spinGroupOwner[groupKey] = targetNode;
                }
                list.Add(mr.transform);
            }
        }

        // Create concentric SpinPivot GameObjects so multi-part rotors/impellers/blades spin cleanly around their center
        foreach (KeyValuePair<string, List<Transform>> kvp in spinGroupMembers)
        {
            MotorComponentNode owner = spinGroupOwner[kvp.Key];
            List<Transform> members = kvp.Value;
            if (members.Count == 0) continue;

            Bounds gb = new Bounds(members[0].position, Vector3.zero);
            bool hasBounds = false;
            foreach (Transform t in members)
            {
                Renderer r = t.GetComponent<Renderer>();
                if (r == null) continue;
                if (!hasBounds) { gb = r.bounds; hasBounds = true; }
                else gb.Encapsulate(r.bounds);
            }

            GameObject pivot = new GameObject($"SpinPivot_{kvp.Key.Replace("::", "_")}");
            pivot.transform.SetParent(owner.transform, false);
            pivot.transform.position = hasBounds ? gb.center : owner.transform.position;
            foreach (Transform t in members)
            {
                t.SetParent(pivot.transform, true);
            }
            twinCtrl.rotatingParts.Add(pivot.transform);
        }

        // Remove leftover empty GLB wrapper hierarchy
        UnityEngine.Object.DestroyImmediate(rawModel);

        // Fit each MotorComponentNode BoxCollider accurately to its child renderers
        foreach (MotorComponentNode node in twinCtrl.componentNodes)
        {
            BoxCollider col = node.GetComponent<BoxCollider>();
            Renderer[] nodeRenderers = node.GetComponentsInChildren<Renderer>(true);
            if (nodeRenderers.Length > 0)
            {
                Bounds b = nodeRenderers[0].bounds;
                for (int i = 1; i < nodeRenderers.Length; i++)
                {
                    b.Encapsulate(nodeRenderers[i].bounds);
                }
                col.center = node.transform.InverseTransformPoint(b.center);
                col.size = new Vector3(
                    Mathf.Max(0.05f, b.size.x),
                    Mathf.Max(0.05f, b.size.y),
                    Mathf.Max(0.05f, b.size.z)
                );
            }
            else
            {
                col.enabled = false;
            }
        }

        int compCount = twinCtrl.componentNodes.Count;
        int meshCount = renderers.Length;
        string prefabPath = $"{PrefabsFolder}/{m.unityPrefabKey}.prefab";
        GameObject savedPrefab = PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
        UnityEngine.Object.DestroyImmediate(root);

        Debug.Log($"[IndusXR FleetSync] Saved {prefabPath} ({compCount} components, {meshCount} meshes).");
        return savedPrefab;
    }

    private static ManifestMeshMapping FindMappingForTransform(Transform t, Dictionary<string, ManifestMeshMapping> meshMap)
    {
        Transform cur = t;
        while (cur != null)
        {
            if (meshMap.TryGetValue(cur.name, out ManifestMeshMapping mm))
            {
                return mm;
            }
            cur = cur.parent;
        }
        return null;
    }

    private static Bounds ComputeCombinedBounds(GameObject go)
    {
        Renderer[] renderers = go.GetComponentsInChildren<Renderer>(true);
        if (renderers.Length == 0) return new Bounds(Vector3.zero, Vector3.zero);
        Bounds b = renderers[0].bounds;
        for (int i = 1; i < renderers.Length; i++)
        {
            b.Encapsulate(renderers[i].bounds);
        }
        return b;
    }
}
#endif
