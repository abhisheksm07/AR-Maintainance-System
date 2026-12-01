using System.IO;
using UnityEditor;
using UnityEditor.Events;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering;
using UnityEngine.UI;
using IndusXR.Core;
using IndusXR.DigitalTwin;
using IndusXR.UI;

namespace IndusXR.Editor
{
    public static class IndusXRSceneSetup
    {
        private const string ScenePath = "Assets/Scenes/SampleScene.unity";
        private static Font _builtinFont;

        public static void BuildSampleSceneBatch()
        {
            BuildSampleScene();
            Debug.Log("[IndusXR] SampleScene built successfully.");
        }

        [MenuItem("IndusXR/Build SampleScene")]
        public static void BuildSampleScene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            _builtinFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");

            Directory.CreateDirectory("Assets/Scenes");
            Directory.CreateDirectory("Assets/Materials");
            Directory.CreateDirectory("Assets/Textures");

            Camera mainCam = Camera.main;
            if (mainCam != null)
            {
                mainCam.clearFlags = CameraClearFlags.SolidColor;
                mainCam.backgroundColor = new Color(0.055f, 0.086f, 0.129f, 1f);
            }

            // Create 3D Electric Induction Motor Root
            GameObject motorRoot = new GameObject("ElectricInductionMotor");
            motorRoot.transform.position = new Vector3(-0.35f, -0.15f, 0f);
            MotorDigitalTwinController motorController = motorRoot.AddComponent<MotorDigitalTwinController>();

            if (mainCam != null)
            {
                OrbitCameraRig orbit = mainCam.gameObject.GetComponent<OrbitCameraRig>();
                if (orbit == null) orbit = mainCam.gameObject.AddComponent<OrbitCameraRig>();
                orbit.target = motorRoot.transform;
                orbit.distance = 3.9f;
            }

            // Build the 7 Motor Components with unique colors & procedural industrial textures
            MotorComponentNode casing = CreateMotorPart(
                "MotorCasing", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(0f, 0f, 0f), new Vector3(1.15f, 0.75f, 1.15f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.22f, 0.44f, 0.70f), new Vector3(0f, 0.9f, 0f), 0.45f, 0.52f);

            MotorComponentNode stator = CreateMotorPart(
                "Stator", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(0f, 0f, 0f), new Vector3(0.92f, 0.62f, 0.92f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.92f, 0.48f, 0.15f), Vector3.zero, 0.75f, 0.65f);

            MotorComponentNode rotor = CreateMotorPart(
                "Rotor", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(0f, 0f, 0f), new Vector3(0.62f, 0.58f, 0.62f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.20f, 0.76f, 0.58f), new Vector3(1.15f, 0f, 0f), 0.70f, 0.62f);

            MotorComponentNode shaft = CreateMotorPart(
                "Shaft", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(0.25f, 0f, 0f), new Vector3(0.18f, 1.15f, 0.18f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.90f, 0.93f, 0.98f), new Vector3(2.0f, 0f, 0f), 0.90f, 0.82f);

            MotorComponentNode bearings = CreateMotorPart(
                "Bearings", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(0.78f, 0f, 0f), new Vector3(0.42f, 0.10f, 0.42f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.95f, 0.78f, 0.22f), new Vector3(1.55f, 0f, 0f), 0.85f, 0.78f);

            MotorComponentNode coolingFan = CreateMotorPart(
                "CoolingFan", motorRoot.transform, PrimitiveType.Cylinder,
                new Vector3(-0.85f, 0f, 0f), new Vector3(0.88f, 0.12f, 0.88f), Quaternion.Euler(0f, 0f, 90f),
                new Color(0.22f, 0.78f, 0.96f), new Vector3(-1.25f, 0f, 0f), 0.35f, 0.60f);

            MotorComponentNode terminalBox = CreateMotorPart(
                "TerminalBox", motorRoot.transform, PrimitiveType.Cube,
                new Vector3(0.05f, 0.72f, 0f), new Vector3(0.42f, 0.28f, 0.42f), Quaternion.identity,
                new Color(0.58f, 0.36f, 0.90f), new Vector3(0f, 1.35f, 0f), 0.30f, 0.48f);

            motorController.componentNodes.AddRange(new[]
            {
                casing, stator, rotor, shaft, bearings, coolingFan, terminalBox
            });
            motorController.rotatingParts.AddRange(new[]
            {
                rotor.transform, shaft.transform, coolingFan.transform
            });

            // Create IndusXR Manager
            GameObject managerGo = new GameObject("IndusXRManager");
            IndusXRBootstrapper bootstrapper = managerGo.AddComponent<IndusXRBootstrapper>();
            LiveTelemetrySync telemetrySync = managerGo.AddComponent<LiveTelemetrySync>();
            MaintenanceHUDController hudController = managerGo.AddComponent<MaintenanceHUDController>();

            bootstrapper.motorController = motorController;
            bootstrapper.hudController = hudController;
            bootstrapper.telemetrySync = telemetrySync;

            telemetrySync.motorController = motorController;
            telemetrySync.hudController = hudController;

            CreateHUD(hudController, motorController, bootstrapper);

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(ScenePath, true)
            };
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
        }

        private static MotorComponentNode CreateMotorPart(
            string key,
            Transform parent,
            PrimitiveType primitive,
            Vector3 localPos,
            Vector3 localScale,
            Quaternion localRot,
            Color color,
            Vector3 explodedOffset,
            float metallic,
            float smoothness)
        {
            GameObject go = GameObject.CreatePrimitive(primitive);
            go.name = key;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            go.transform.localRotation = localRot;

            Renderer renderer = go.GetComponent<Renderer>();
            Shader shader = GraphicsSettings.currentRenderPipeline != null
                ? Shader.Find("Universal Render Pipeline/Lit")
                : Shader.Find("Standard");
            if (shader == null) shader = Shader.Find("Standard");

            Texture2D tex = CreateIndustrialTexture(key);

            Material mat = new Material(shader);
            mat.color = color;
            mat.mainTexture = tex;
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
            if (mat.HasProperty("_Glossiness")) mat.SetFloat("_Glossiness", smoothness);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);

            string matPath = $"Assets/Materials/{key}_Mat.mat";
            if (File.Exists(matPath)) AssetDatabase.DeleteAsset(matPath);
            AssetDatabase.CreateAsset(mat, matPath);
            renderer.sharedMaterial = mat;

            MotorComponentNode node = go.AddComponent<MotorComponentNode>();
            node.componentKey = key;
            node.explodedOffset = explodedOffset;
            return node;
        }

        private static Texture2D CreateIndustrialTexture(string key)
        {
            const int size = 128;
            Texture2D tex = new Texture2D(size, size, TextureFormat.RGBA32, false);
            Color[] pixels = new Color[size * size];

            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float v = 0.88f;

                    switch (key)
                    {
                        case "MotorCasing":
                            // Ribbed cooling fins along X
                            v = (x % 16 < 6) ? 0.62f : 0.95f;
                            break;
                        case "Stator":
                            // Copper coil windings
                            v = ((x + y) % 10 < 5) ? 0.72f : 1.0f;
                            break;
                        case "Rotor":
                            // Squirrel-cage lamination bars
                            v = (x % 12 < 3) ? 0.55f : 0.92f;
                            if (y % 8 == 0) v *= 0.88f;
                            break;
                        case "Shaft":
                            // Brushed machined steel
                            v = 0.85f + 0.15f * Mathf.Sin(y * 0.6f);
                            break;
                        case "Bearings":
                            // Precision bearing raceway dots
                            int cx = (x % 32) - 16;
                            int cy = (y % 32) - 16;
                            v = (cx * cx + cy * cy < 64) ? 0.60f : 0.96f;
                            break;
                        case "CoolingFan":
                            // Radial blade louvers
                            v = ((x * 2 + y) % 16 < 7) ? 0.60f : 0.98f;
                            break;
                        case "TerminalBox":
                            // Electrical enclosure panel border + hazard stripe
                            bool border = x < 8 || x > size - 8 || y < 8 || y > size - 8;
                            bool stripe = y > size - 22 && ((x + y) % 16 < 8);
                            v = stripe ? 0.55f : (border ? 0.70f : 0.95f);
                            break;
                    }

                    pixels[y * size + x] = new Color(v, v, v, 1f);
                }
            }

            tex.SetPixels(pixels);
            tex.Apply();

            string texPath = $"Assets/Textures/{key}_Tex.png";
            File.WriteAllBytes(texPath, tex.EncodeToPNG());
            AssetDatabase.ImportAsset(texPath, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Texture2D>(texPath);
        }

        private static void CreateHUD(
            MaintenanceHUDController hud,
            MotorDigitalTwinController motorController,
            IndusXRBootstrapper bootstrapper)
        {
            GameObject canvasGo = new GameObject("HUDCanvas");
            Canvas canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            CanvasScaler scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            canvasGo.AddComponent<GraphicRaycaster>();

            if (Object.FindFirstObjectByType<EventSystem>() == null)
            {
                GameObject esGo = new GameObject("EventSystem");
                esGo.AddComponent<EventSystem>();
                esGo.AddComponent<StandaloneInputModule>();
            }

            // 1. Top Telemetry & Connection Bar
            RectTransform topPanel = CreatePanel("TopTelemetryPanel", canvasGo.transform,
                new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0.5f, 1f),
                new Vector2(0f, -16f), new Vector2(-32f, 92f), new Color(0.05f, 0.08f, 0.13f, 0.88f));

            hud.connectionStatusText = CreateUIText("ConnectionStatusText", topPanel,
                new Vector2(20f, -10f), new Vector2(1150f, 30f), 19, FontStyle.Bold, new Color(0.22f, 0.74f, 0.97f),
                "INDUSXR DIGITAL TWIN  |  READY");

            hud.telemetryText = CreateUIText("TelemetryText", topPanel,
                new Vector2(20f, -46f), new Vector2(1150f, 34f), 20, FontStyle.Normal, Color.white,
                "TEMP: --.- °C   |   VIB: --.-- mm/s   |   RPM: ----   |   TORQUE: --.- Nm");

            hud.alertBannerText = CreateUIText("AlertBannerText", topPanel,
                new Vector2(1240f, -24f), new Vector2(600f, 44f), 22, FontStyle.Bold, new Color(0.35f, 0.95f, 0.55f),
                "NORMAL");
            hud.alertBannerText.alignment = TextAnchor.MiddleRight;

            // 2. Left Step Roadmap Sidebar (All 7 Steps Highlighted)
            RectTransform roadmapPanel = CreatePanel("StepRoadmapPanel", canvasGo.transform,
                new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(16f, -120f), new Vector2(410f, 570f), new Color(0.05f, 0.08f, 0.13f, 0.86f));

            CreateUIText("RoadmapHeader", roadmapPanel,
                new Vector2(16f, -12f), new Vector2(378f, 28f), 17, FontStyle.Bold, new Color(0.22f, 0.74f, 0.97f),
                "MAINTENANCE STEPS ROADMAP");

            hud.stepRoadmapText = CreateUIText("StepRoadmapText", roadmapPanel,
                new Vector2(16f, -46f), new Vector2(378f, 512f), 15, FontStyle.Normal, new Color(0.85f, 0.90f, 0.95f),
                "Waiting for procedure steps...");

            // 3. Bottom Detailed Step + DOs / DON'Ts Panel
            RectTransform stepPanel = CreatePanel("StepGuidePanel", canvasGo.transform,
                new Vector2(0f, 0f), new Vector2(0f, 0f), new Vector2(0f, 0f),
                new Vector2(16f, 16f), new Vector2(1320f, 355f), new Color(0.05f, 0.08f, 0.13f, 0.90f));

            hud.stepCounterText = CreateUIText("StepCounterText", stepPanel,
                new Vector2(18f, -10f), new Vector2(1280f, 28f), 17, FontStyle.Bold, new Color(0.98f, 0.75f, 0.14f),
                "STEP 0 OF 0");

            hud.stepTitleText = CreateUIText("StepTitleText", stepPanel,
                new Vector2(18f, -40f), new Vector2(1280f, 34f), 23, FontStyle.Bold, Color.white,
                "Waiting for Maintenance Session...");

            hud.instructionsText = CreateUIText("InstructionsText", stepPanel,
                new Vector2(18f, -80f), new Vector2(730f, 215f), 16, FontStyle.Normal, new Color(0.88f, 0.92f, 0.96f),
                "Click 'Launch Unity Digital Twin' in the React web portal (http://localhost:5173) to load detailed steps, checklist, and DOs/DON'Ts.");

            hud.dosText = CreateUIText("DosText", stepPanel,
                new Vector2(768f, -80f), new Vector2(530f, 104f), 15, FontStyle.Normal, new Color(0.86f, 0.99f, 0.90f),
                "<color=#4ADE80><b>DOs (Best Practices)</b></color>\n• Follow LOTO & torque specs.");

            hud.dontsText = CreateUIText("DontsText", stepPanel,
                new Vector2(768f, -190f), new Vector2(530f, 104f), 15, FontStyle.Normal, new Color(0.99f, 0.89f, 0.89f),
                "<color=#F87171><b>DON'Ts (Prohibited)</b></color>\n• Never bypass safety isolation.");

            hud.safetyWarningText = CreateUIText("SafetyWarningText", stepPanel,
                new Vector2(18f, -306f), new Vector2(1280f, 40f), 16, FontStyle.Bold, new Color(1f, 0.55f, 0.25f),
                "");

            // 4. Bottom-Right Control Buttons (Step Navigation + 3D Tools + Complete)
            RectTransform controlsPanel = CreatePanel("ControlsPanel", canvasGo.transform,
                new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(1f, 0f),
                new Vector2(-16f, 16f), new Vector2(552f, 152f), new Color(0.05f, 0.08f, 0.13f, 0.90f));

            Button prevBtn = CreateButton("PrevStepButton", controlsPanel, "< Prev Step",
                new Vector2(12f, 82f), new Vector2(260f, 56f), new Color(0.22f, 0.28f, 0.38f));
            UnityEventTools.AddPersistentListener(prevBtn.onClick, bootstrapper.PreviousStep);

            Button nextBtn = CreateButton("NextStepButton", controlsPanel, "Next Step >",
                new Vector2(280f, 82f), new Vector2(260f, 56f), new Color(0.22f, 0.28f, 0.38f));
            UnityEventTools.AddPersistentListener(nextBtn.onClick, bootstrapper.NextStep);

            Button xrayBtn = CreateButton("ToggleXRayButton", controlsPanel, "Toggle X-Ray",
                new Vector2(12f, 14f), new Vector2(168f, 56f), new Color(0.18f, 0.38f, 0.62f));
            UnityEventTools.AddPersistentListener(xrayBtn.onClick, motorController.ToggleXRayMode);

            Button explodeBtn = CreateButton("ExplodeViewButton", controlsPanel, "Explode View",
                new Vector2(192f, 14f), new Vector2(168f, 56f), new Color(0.25f, 0.45f, 0.52f));
            UnityEventTools.AddPersistentListener(explodeBtn.onClick, motorController.ToggleExplodedView);

            Button completeBtn = CreateButton("CompleteStepButton", controlsPanel, "Complete Step",
                new Vector2(372f, 14f), new Vector2(168f, 56f), new Color(0.15f, 0.60f, 0.35f));
            UnityEventTools.AddPersistentListener(completeBtn.onClick, bootstrapper.CompleteCurrentStepVerified);
        }

        private static RectTransform CreatePanel(
            string name, Transform parent,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 pivot,
            Vector2 anchoredPos, Vector2 size, Color bgColor)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.pivot = pivot;
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;
            Image img = go.AddComponent<Image>();
            img.color = bgColor;
            return rt;
        }

        private static Text CreateUIText(
            string name, Transform parent,
            Vector2 anchoredPos, Vector2 size,
            int fontSize, FontStyle style, Color color, string initialText)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0f, 1f);
            rt.anchorMax = new Vector2(0f, 1f);
            rt.pivot = new Vector2(0f, 1f);
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;

            Text txt = go.AddComponent<Text>();
            txt.font = _builtinFont;
            txt.fontSize = fontSize;
            txt.fontStyle = style;
            txt.color = color;
            txt.text = initialText;
            txt.supportRichText = true;
            txt.horizontalOverflow = HorizontalWrapMode.Wrap;
            txt.verticalOverflow = VerticalWrapMode.Overflow;
            return txt;
        }

        private static Button CreateButton(
            string name, Transform parent, string label,
            Vector2 anchoredPos, Vector2 size, Color bgColor)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0f, 0f);
            rt.anchorMax = new Vector2(0f, 0f);
            rt.pivot = new Vector2(0f, 0f);
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;

            Image img = go.AddComponent<Image>();
            img.color = bgColor;
            Button btn = go.AddComponent<Button>();

            GameObject txtGo = new GameObject("Text");
            txtGo.transform.SetParent(go.transform, false);
            RectTransform txtRt = txtGo.AddComponent<RectTransform>();
            txtRt.anchorMin = Vector2.zero;
            txtRt.anchorMax = Vector2.one;
            txtRt.offsetMin = Vector2.zero;
            txtRt.offsetMax = Vector2.zero;

            Text txt = txtGo.AddComponent<Text>();
            txt.font = _builtinFont;
            txt.text = label;
            txt.fontSize = 18;
            txt.fontStyle = FontStyle.Bold;
            txt.color = Color.white;
            txt.alignment = TextAnchor.MiddleCenter;

            return btn;
        }
    }
}
