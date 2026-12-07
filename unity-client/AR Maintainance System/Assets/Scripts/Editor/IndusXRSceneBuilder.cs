using UnityEditor;
using UnityEngine;
using UnityEngine.UI;
using IndusXR.Core;
using IndusXR.DigitalTwin;
using IndusXR.UI;

public class IndusXRSceneBuilder : EditorWindow
{
    [MenuItem("IndusXR/Build Complete Motor Digital Twin Scene")]
    public static void BuildCompleteScene()
    {
        // 1. Clean existing built objects if re-running
        GameObject existingMotor = GameObject.Find("ElectricInductionMotor");
        if (existingMotor != null) DestroyImmediate(existingMotor);

        GameObject existingSys = GameObject.Find("SystemController");
        if (existingSys != null) DestroyImmediate(existingSys);

        GameObject existingCanvas = GameObject.Find("MaintenanceHUDCanvas");
        if (existingCanvas != null) DestroyImmediate(existingCanvas);

        // 2. Create Root Motor Assembly
        GameObject motorRoot = new GameObject("ElectricInductionMotor");
        motorRoot.transform.position = Vector3.zero;
        MotorDigitalTwinController twinController = motorRoot.AddComponent<MotorDigitalTwinController>();

        // Helper to create URP-compatible PBR materials
        Material MakeMat(Color color, float metallic, float smoothness, bool transparent = false)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            Material mat = new Material(shader);
            mat.color = color;
            mat.SetFloat("_Metallic", metallic);
            mat.SetFloat("_Smoothness", smoothness);

            if (transparent)
            {
                mat.SetFloat("_Surface", 1); // 1 = Transparent in URP Lit
                mat.SetFloat("_Blend", 0);
                mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
                mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
                mat.SetInt("_ZWrite", 0);
                mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                mat.renderQueue = 3000;
            }
            return mat;
        }

        // Helper to build each sub-component node
        MotorComponentNode CreatePart(string key, Vector3 explodedOffset, Material mat, System.Action<GameObject> buildGeometry)
        {
            GameObject partObj = new GameObject(key);
            partObj.transform.SetParent(motorRoot.transform, false);

            BoxCollider col = partObj.AddComponent<BoxCollider>();
            MotorComponentNode node = partObj.AddComponent<MotorComponentNode>();
            node.componentKey = key;
            node.explodedOffset = explodedOffset;

            buildGeometry(partObj);

            foreach (Renderer r in partObj.GetComponentsInChildren<Renderer>())
            {
                r.sharedMaterial = mat;
                // Remove child colliders so raycasts hit the parent MotorComponentNode collider cleanly
                Collider childCol = r.GetComponent<Collider>();
                if (childCol != null) DestroyImmediate(childCol);
            }

            // Fit parent BoxCollider to combined child bounds
            Bounds bounds = new Bounds(partObj.transform.position, Vector3.zero);
            foreach (Renderer r in partObj.GetComponentsInChildren<Renderer>())
            {
                bounds.Encapsulate(r.bounds);
            }
            col.center = partObj.transform.InverseTransformPoint(bounds.center);
            col.size = bounds.size;

            twinController.componentNodes.Add(node);
            return node;
        }

        // ------------------------------------------------------------------
        // BUILD ALL 7 ELECTRIC INDUCTION MOTOR COMPONENTS
        // ------------------------------------------------------------------

        // 1. MotorCasing (Finned Cast-Iron Cylinder + Mounting Base)
        Material casingMat = MakeMat(new Color(0.22f, 0.28f, 0.36f, 0.92f), 0.65f, 0.45f, true);
        CreatePart("MotorCasing", Vector3.zero, casingMat, (parent) =>
        {
            GameObject shell = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            shell.transform.SetParent(parent.transform, false);
            shell.transform.localRotation = Quaternion.Euler(0, 0, 90);
            shell.transform.localScale = new Vector3(1.5f, 0.85f, 1.5f);

            // Cooling fins
            for (int i = -5; i <= 5; i++)
            {
                GameObject fin = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                fin.transform.SetParent(parent.transform, false);
                fin.transform.localPosition = new Vector3(i * 0.14f, 0, 0);
                fin.transform.localRotation = Quaternion.Euler(0, 0, 90);
                fin.transform.localScale = new Vector3(1.62f, 0.02f, 1.62f);
            }

            // Mounting base plate
            GameObject baseFeet = GameObject.CreatePrimitive(PrimitiveType.Cube);
            baseFeet.transform.SetParent(parent.transform, false);
            baseFeet.transform.localPosition = new Vector3(0, -0.78f, 0);
            baseFeet.transform.localScale = new Vector3(1.5f, 0.14f, 1.4f);
        });

        // 2. Stator (Copper Windings Core)
        Material statorMat = MakeMat(new Color(0.85f, 0.48f, 0.08f, 1f), 0.85f, 0.6f);
        CreatePart("Stator", new Vector3(0, 0, 0), statorMat, (parent) =>
        {
            GameObject core = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            core.transform.SetParent(parent.transform, false);
            core.transform.localRotation = Quaternion.Euler(0, 0, 90);
            core.transform.localScale = new Vector3(1.26f, 0.65f, 1.26f);
        });

        // 3. Rotor (Squirrel-Cage Aluminum Core)
        Material rotorMat = MakeMat(new Color(0.45f, 0.52f, 0.60f, 1f), 0.85f, 0.55f);
        CreatePart("Rotor", new Vector3(0.45f, 0, 0), rotorMat, (parent) =>
        {
            GameObject rotor = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            rotor.transform.SetParent(parent.transform, false);
            rotor.transform.localRotation = Quaternion.Euler(0, 0, 90);
            rotor.transform.localScale = new Vector3(0.85f, 0.58f, 0.85f);
        });

        // 4. Shaft (Drive-End to Non-Drive-End Steel Shaft)
        Material shaftMat = MakeMat(new Color(0.88f, 0.90f, 0.94f, 1f), 0.92f, 0.75f);
        CreatePart("Shaft", new Vector3(0.85f, 0, 0), shaftMat, (parent) =>
        {
            GameObject shaft = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            shaft.transform.SetParent(parent.transform, false);
            shaft.transform.localRotation = Quaternion.Euler(0, 0, 90);
            shaft.transform.localScale = new Vector3(0.22f, 1.35f, 0.22f);
        });

        // 5. Bearings (Drive End & Non-Drive End)
        Material bearingMat = MakeMat(new Color(0.22f, 0.74f, 0.97f, 1f), 0.85f, 0.7f);
        CreatePart("Bearings", new Vector3(1.15f, 0, 0), bearingMat, (parent) =>
        {
            GameObject de = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            de.transform.SetParent(parent.transform, false);
            de.transform.localPosition = new Vector3(0.88f, 0, 0);
            de.transform.localRotation = Quaternion.Euler(0, 0, 90);
            de.transform.localScale = new Vector3(0.44f, 0.08f, 0.44f);

            GameObject nde = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            nde.transform.SetParent(parent.transform, false);
            nde.transform.localPosition = new Vector3(-0.88f, 0, 0);
            nde.transform.localRotation = Quaternion.Euler(0, 0, 90);
            nde.transform.localScale = new Vector3(0.44f, 0.08f, 0.44f);
        });

        // 6. CoolingFan (Non-Drive End Radial Fan + Blades)
        Material fanMat = MakeMat(new Color(0.13f, 0.77f, 0.37f, 1f), 0.35f, 0.5f);
        CreatePart("CoolingFan", new Vector3(-0.95f, 0, 0), fanMat, (parent) =>
        {
            GameObject hub = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            hub.transform.SetParent(parent.transform, false);
            hub.transform.localPosition = new Vector3(-1.12f, 0, 0);
            hub.transform.localRotation = Quaternion.Euler(0, 0, 90);
            hub.transform.localScale = new Vector3(0.36f, 0.1f, 0.36f);

            for (int b = 0; b < 8; b++)
            {
                GameObject blade = GameObject.CreatePrimitive(PrimitiveType.Cube);
                blade.transform.SetParent(parent.transform, false);
                float angle = (b / 8f) * Mathf.PI * 2f;
                blade.transform.localPosition = new Vector3(-1.12f, Mathf.Cos(angle) * 0.34f, Mathf.Sin(angle) * 0.34f);
                blade.transform.localRotation = Quaternion.Euler(angle * Mathf.Rad2Deg, 0, 0);
                blade.transform.localScale = new Vector3(0.16f, 0.42f, 0.03f);
            }
        });

        // 7. TerminalBox (Top IP55 Enclosure + Lid)
        Material tboxMat = MakeMat(new Color(0.30f, 0.36f, 0.45f, 1f), 0.65f, 0.5f);
        CreatePart("TerminalBox", new Vector3(0, 0.65f, 0), tboxMat, (parent) =>
        {
            GameObject boxBase = GameObject.CreatePrimitive(PrimitiveType.Cube);
            boxBase.transform.SetParent(parent.transform, false);
            boxBase.transform.localPosition = new Vector3(0.1f, 0.92f, 0);
            boxBase.transform.localScale = new Vector3(0.52f, 0.30f, 0.52f);

            GameObject lid = GameObject.CreatePrimitive(PrimitiveType.Cube);
            lid.transform.SetParent(parent.transform, false);
            lid.transform.localPosition = new Vector3(0.1f, 1.10f, 0);
            lid.transform.localScale = new Vector3(0.56f, 0.06f, 0.56f);
        });

        // 3. Configure Main Camera with OrbitCameraRig
        Camera mainCam = Camera.main;
        if (mainCam != null)
        {
            OrbitCameraRig rig = mainCam.GetComponent<OrbitCameraRig>();
            if (rig == null) rig = mainCam.gameObject.AddComponent<OrbitCameraRig>();
            rig.target = motorRoot.transform;
            rig.distance = 3.6f;
        }

        // 4. Create Maintenance HUD Canvas
        GameObject canvasObj = new GameObject("MaintenanceHUDCanvas");
        Canvas canvas = canvasObj.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvasObj.AddComponent<CanvasScaler>().uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        canvasObj.AddComponent<GraphicRaycaster>();
        MaintenanceHUDController hud = canvasObj.AddComponent<MaintenanceHUDController>();

        GameObject panel = new GameObject("HUDPanel");
        panel.transform.SetParent(canvasObj.transform, false);
        Image panelImg = panel.AddComponent<Image>();
        panelImg.color = new Color(0.06f, 0.09f, 0.16f, 0.88f);
        RectTransform panelRect = panel.GetComponent<RectTransform>();
        panelRect.anchorMin = new Vector2(0.02f, 0.02f);
        panelRect.anchorMax = new Vector2(0.98f, 0.28f);
        panelRect.offsetMin = Vector2.zero;
        panelRect.offsetMax = Vector2.zero;

        Text CreateLabel(string name, Vector2 minAnchor, Vector2 maxAnchor, float fontSize, Color col)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(panel.transform, false);
            Text tmp = go.AddComponent<Text>();
            tmp.supportRichText = true; tmp.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); tmp.fontSize = (int)fontSize;
            tmp.color = col;
            RectTransform rt = go.GetComponent<RectTransform>();
            rt.anchorMin = minAnchor;
            rt.anchorMax = maxAnchor;
            rt.offsetMin = new Vector2(12, 4);
            rt.offsetMax = new Vector2(-12, -4);
            return tmp;
        }

        hud.stepCounterText = CreateLabel("StepCounterText", new Vector2(0f, 0.78f), new Vector2(0.5f, 0.98f), 14, new Color(0.22f, 0.74f, 0.97f));
        hud.stepTitleText = CreateLabel("StepTitleText", new Vector2(0f, 0.55f), new Vector2(0.75f, 0.80f), 18, Color.white);
        hud.instructionsText = CreateLabel("InstructionsText", new Vector2(0f, 0.25f), new Vector2(0.75f, 0.56f), 14, new Color(0.82f, 0.86f, 0.92f));
        hud.safetyWarningText = CreateLabel("SafetyWarningText", new Vector2(0f, 0.02f), new Vector2(0.75f, 0.25f), 13, new Color(0.98f, 0.45f, 0.45f));

        // Wire Interactive UI Buttons
        void CreateButton(string name, string label, Vector2 minAnchor, Vector2 maxAnchor, Color bgColor, UnityEngine.Events.UnityAction onClick)
        {
            GameObject btnGo = new GameObject(name);
            btnGo.transform.SetParent(panel.transform, false);
            Image img = btnGo.AddComponent<Image>();
            img.color = bgColor;
            Button btn = btnGo.AddComponent<Button>();
            btn.onClick.AddListener(onClick);

            RectTransform rt = btnGo.GetComponent<RectTransform>();
            rt.anchorMin = minAnchor;
            rt.anchorMax = maxAnchor;
            rt.offsetMin = new Vector2(6, 6);
            rt.offsetMax = new Vector2(-6, -6);

            GameObject txtGo = new GameObject("Text");
            txtGo.transform.SetParent(btnGo.transform, false);
            Text tmp = txtGo.AddComponent<Text>();
            tmp.text = label;
            tmp.supportRichText = true; tmp.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); tmp.fontSize = 14;
            tmp.alignment = TextAnchor.MiddleCenter;
            tmp.color = Color.white;
            RectTransform trt = txtGo.GetComponent<RectTransform>();
            trt.anchorMin = Vector2.zero;
            trt.anchorMax = Vector2.one;
            trt.offsetMin = Vector2.zero;
            trt.offsetMax = Vector2.zero;
        }

        CreateButton("BtnToggleXRay", "Toggle X-Ray", new Vector2(0.76f, 0.66f), new Vector2(0.99f, 0.96f), new Color(0.01f, 0.52f, 0.78f), () => twinController.ToggleXRayMode());
        CreateButton("BtnToggleExplode", "Explode View", new Vector2(0.76f, 0.34f), new Vector2(0.99f, 0.64f), new Color(0.01f, 0.52f, 0.78f), () => twinController.ToggleExplodedView());

        // 5. Create Component Inspector Panel (Top-Right)
        GameObject inspectorPanelObj = new GameObject("ComponentInspectorPanel");
        inspectorPanelObj.transform.SetParent(canvasObj.transform, false);
        Image inspectorImg = inspectorPanelObj.AddComponent<Image>();
        inspectorImg.color = new Color(0.06f, 0.09f, 0.16f, 0.94f);
        RectTransform inspectorRect = inspectorPanelObj.GetComponent<RectTransform>();
        inspectorRect.anchorMin = new Vector2(0.68f, 0.35f);
        inspectorRect.anchorMax = new Vector2(0.98f, 0.96f);
        inspectorRect.offsetMin = Vector2.zero;
        inspectorRect.offsetMax = Vector2.zero;

        Text CreateInspectorLabel(string name, Vector2 minAnchor, Vector2 maxAnchor, float fontSize, Color col, string text)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(inspectorPanelObj.transform, false);
            Text tmp = go.AddComponent<Text>();
            tmp.text = text;
            tmp.supportRichText = true; tmp.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); tmp.fontSize = (int)fontSize;
            tmp.color = col;
            RectTransform rt = go.GetComponent<RectTransform>();
            rt.anchorMin = minAnchor;
            rt.anchorMax = maxAnchor;
            rt.offsetMin = new Vector2(14, 8);
            rt.offsetMax = new Vector2(-14, -8);
            return tmp;
        }

        Text titleTxt = CreateInspectorLabel("InspectorTitle", new Vector2(0f, 0.85f), new Vector2(1f, 1f), 16, new Color(0.22f, 0.74f, 0.97f), "COMPONENT INSPECTOR");
        Text specsTxt = CreateInspectorLabel("ComponentSpecsText", new Vector2(0f, 0.40f), new Vector2(1f, 0.84f), 13, Color.white, "Click any 3D motor component to inspect specifications and fault status.");
        Text faultTxt = CreateInspectorLabel("FaultStatusText", new Vector2(0f, 0.22f), new Vector2(1f, 0.40f), 13, new Color(0.35f, 0.95f, 0.55f), "STATUS: NOMINAL");

        // Resolve Fault Button
        GameObject resolveBtnGo = new GameObject("ResolveFaultButton");
        resolveBtnGo.transform.SetParent(inspectorPanelObj.transform, false);
        Image resolveImg = resolveBtnGo.AddComponent<Image>();
        resolveImg.color = new Color(0.15f, 0.65f, 0.30f);
        Button resolveBtn = resolveBtnGo.AddComponent<Button>();
        RectTransform resolveRt = resolveBtnGo.GetComponent<RectTransform>();
        resolveRt.anchorMin = new Vector2(0.05f, 0.05f);
        resolveRt.anchorMax = new Vector2(0.65f, 0.20f);
        resolveRt.offsetMin = Vector2.zero;
        resolveRt.offsetMax = Vector2.zero;

        GameObject resolveTxtGo = new GameObject("Text");
        resolveTxtGo.transform.SetParent(resolveBtnGo.transform, false);
        Text resolveTmp = resolveTxtGo.AddComponent<Text>();
        resolveTmp.text = "Resolve Fault";
        resolveTmp.supportRichText = true; resolveTmp.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); resolveTmp.fontSize = 14;
        resolveTmp.alignment = TextAnchor.MiddleCenter;
        resolveTmp.color = Color.white;
        RectTransform resolveTrt = resolveTxtGo.GetComponent<RectTransform>();
        resolveTrt.anchorMin = Vector2.zero;
        resolveTrt.anchorMax = Vector2.one;
        resolveTrt.offsetMin = Vector2.zero;
        resolveTrt.offsetMax = Vector2.zero;

        // Close Button
        GameObject closeBtnGo = new GameObject("CloseButton");
        closeBtnGo.transform.SetParent(inspectorPanelObj.transform, false);
        Image closeImg = closeBtnGo.AddComponent<Image>();
        closeImg.color = new Color(0.28f, 0.34f, 0.44f);
        Button closeBtn = closeBtnGo.AddComponent<Button>();
        RectTransform closeRt = closeBtnGo.GetComponent<RectTransform>();
        closeRt.anchorMin = new Vector2(0.70f, 0.05f);
        closeRt.anchorMax = new Vector2(0.95f, 0.20f);
        closeRt.offsetMin = Vector2.zero;
        closeRt.offsetMax = Vector2.zero;

        GameObject closeTxtGo = new GameObject("Text");
        closeTxtGo.transform.SetParent(closeBtnGo.transform, false);
        Text closeTmp = closeTxtGo.AddComponent<Text>();
        closeTmp.text = "Close";
        closeTmp.supportRichText = true; closeTmp.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); closeTmp.fontSize = 14;
        closeTmp.alignment = TextAnchor.MiddleCenter;
        closeTmp.color = Color.white;
        RectTransform closeTrt = closeTxtGo.GetComponent<RectTransform>();
        closeTrt.anchorMin = Vector2.zero;
        closeTrt.anchorMax = Vector2.one;
        closeTrt.offsetMin = Vector2.zero;
        closeTrt.offsetMax = Vector2.zero;

        // Start hidden by default
        inspectorPanelObj.SetActive(false);

        // 6. Create SystemController, Bootstrapper, LiveTelemetrySync, and ComponentInspectorController
        GameObject sysObj = new GameObject("SystemController");
        IndusXRBootstrapper bootstrapper = sysObj.AddComponent<IndusXRBootstrapper>();
        LiveTelemetrySync telemetrySync = sysObj.AddComponent<LiveTelemetrySync>();
        ComponentInspectorController inspectorCtrl = sysObj.AddComponent<ComponentInspectorController>();

        bootstrapper.motorController = twinController;
        bootstrapper.hudController = hud;
        bootstrapper.telemetrySync = telemetrySync;

        telemetrySync.motorController = twinController;
        telemetrySync.hudController = hud;

        inspectorCtrl.motorController = twinController;
        inspectorCtrl.telemetrySync = telemetrySync;
        inspectorCtrl.inspectorPanel = inspectorPanelObj;
        inspectorCtrl.panelTitleText = titleTxt;
        inspectorCtrl.componentSpecsText = specsTxt;
        inspectorCtrl.faultStatusText = faultTxt;
        inspectorCtrl.resolveFaultButton = resolveBtn;
        inspectorCtrl.closeInspectorButton = closeBtn;

        Selection.activeGameObject = sysObj;
        Debug.Log("[IndusXR] Built complete 7-component Electric Induction Motor, Orbit Camera, HUD Canvas, Component Inspector, and SystemController!");
    }
}
