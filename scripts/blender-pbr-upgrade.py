"""
Blender headless PBR upgrade pipeline for IndusXR Engine-X GLB models.

Key improvements over raw Engine-X GLBs (which have UV=0 and TEX=0):
  1. Preserves EVERY exact object/node name (keeps 7/7 component mapping in web & Unity).
  2. Generates clean Cube-Projected UVs (TEXCOORD_0) at consistent physical scale.
  3. Bakes real tinted BaseColor maps directly as image files (NO ShaderNodeMix nodes
     that Blender's glTF 2.0 exporter silently drops!), using the downloaded CC0
     ambientCG 1K PBR sets in assets-pipeline/textures/.
  4. Wires glTF-compliant Principled BSDF channels:
       - Base Color (sRGB, tinted photo texture -> baseColorTexture)
       - Roughness (Non-Color -> metallicRoughnessTexture G)
       - Metalness (Non-Color -> metallicRoughnessTexture B)
       - NormalGL  (Non-Color -> ShaderNodeNormalMap -> normalTexture)
       - Occlusion (when AmbientOcclusion map exists, via glTF Material Output node)
  5. Uses authentic per-machine OEM industrial enamel colors instead of one flat blue.

Usage:
  blender --background --python scripts/blender-pbr-upgrade.py
  blender --background --python scripts/blender-pbr-upgrade.py -- --model electric_induction_motor.glb
"""

import os
import sys
import glob
import bpy  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
MODELS_DIR = os.path.join(ROOT_DIR, "frontend", "public", "assets", "models")
OUT_DIR = os.path.join(ROOT_DIR, "assets-pipeline", "textured")
TEX_DIR = os.path.join(ROOT_DIR, "assets-pipeline", "textures")
TINTED_DIR = os.path.join(TEX_DIR, "_tinted")

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY_MODEL = None
if "--model" in argv:
    idx = argv.index("--model")
    if idx + 1 < len(argv):
        ONLY_MODEL = argv[idx + 1]

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TINTED_DIR, exist_ok=True)

# Authentic OEM industrial enamel body colors per machine file
MACHINE_ENAMEL_COLORS = {
    "electric_induction_motor.glb": (0.12, 0.34, 0.62, 1.0),  # ABB Industrial Blue
    "centrifugal_process_pump.glb": (0.09, 0.36, 0.44, 1.0),  # KSB Deep Process Teal
    "rotary_screw_compressor.glb":  (0.24, 0.31, 0.38, 1.0),  # Atlas Industrial Slate
    "gearbox_assy.glb":             (0.18, 0.27, 0.39, 1.0),  # SEW Charcoal-Blue
    "plate_heat_exchanger.glb":     (0.11, 0.32, 0.56, 1.0),  # Alfa Laval Frame Blue
    "hydraulic_cylinder.glb":       (0.76, 0.52, 0.08, 1.0),  # Industrial Hydraulic Ochre
    "planetary_gearbox.glb":        (0.22, 0.26, 0.31, 1.0),  # Hardened Gunmetal Grey
    "gate_valve.glb":               (0.20, 0.24, 0.28, 1.0),  # Ductile Cast Iron Grey
    "synchronous_alternator.glb":   (0.16, 0.22, 0.30, 1.0),  # Stamford Deep Navy-Grey
    "turbocharger.glb":             (0.58, 0.61, 0.65, 1.0),  # Cast Aluminum Housing
}


def find_tex(folder, suffixes):
    base = os.path.join(TEX_DIR, folder)
    if not os.path.isdir(base):
        return None
    for f in os.listdir(base):
        fl = f.lower()
        if any(s in fl for s in suffixes) and fl.endswith((".jpg", ".jpeg", ".png")):
            return os.path.join(base, f)
    return None


def load_img(path, non_color=False):
    if not path:
        return None
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    return img


def make_tinted_color_map(src_path, tint_rgba, cache_key, strength=0.65):
    """Creates a glTF-safe tinted sRGB JPG/PNG baked on disk (no ShaderNodeMix lost on export)."""
    if not src_path:
        return None
    out_path = os.path.join(TINTED_DIR, f"{cache_key}.png")
    if os.path.exists(out_path):
        return out_path

    src = bpy.data.images.load(src_path, check_existing=False)
    w, h = src.size
    # Read flat RGBA float pixels and tint RGB toward OEM enamel color while preserving grain/scratches
    try:
        import numpy as np  # bundled inside Blender
        px = np.array(src.pixels[:], dtype=np.float32).reshape((h, w, 4))
        rgb = px[:, :, :3]
        # Normalize luminance slightly so dark metals still take colored paint realistically
        lum = np.clip(rgb.mean(axis=2, keepdims=True) * 1.35 + 0.25, 0.15, 1.25)
        tint = np.array(tint_rgba[:3], dtype=np.float32).reshape((1, 1, 3))
        tinted = np.clip(rgb * (1.0 - strength) + (tint * lum) * strength, 0.0, 1.0)
        px[:, :, :3] = tinted
        px[:, :, 3] = 1.0

        dst = bpy.data.images.new(name=f"tinted_{cache_key}", width=w, height=h, alpha=False)
        dst.colorspace_settings.name = "sRGB"
        dst.pixels.foreach_set(px.ravel())
        dst.filepath_raw = out_path
        dst.file_format = "PNG"
        dst.save()
        bpy.data.images.remove(dst)
    finally:
        bpy.data.images.remove(src)

    return out_path


def classify_part(name, model_filename):
    n = name.lower()
    enamel = MACHINE_ENAMEL_COLORS.get(model_filename, (0.17, 0.31, 0.46, 1.0))

    if "hot water channel" in n:
        return ("fluid_hot", (0.90, 0.29, 0.18, 0.62), 0.05, 0.16, None, 0.0)
    if "cold water channel" in n:
        return ("fluid_cold", (0.06, 0.65, 0.91, 0.62), 0.05, 0.16, None, 0.0)
    if any(k in n for k in ["hydraulic oil", "gear oil", "crankcase oil"]):
        return ("fluid_oil", (0.85, 0.60, 0.14, 0.72), 0.08, 0.12, None, 0.0)
    if any(k in n for k in ["sight glass", "gauge"]):
        return ("glass", (0.86, 0.93, 1.0, 0.42), 0.05, 0.06, None, 0.0)
    if any(k in n for k in ["coil", "winding", "damper", "armature"]):
        return ("copper", (0.80, 0.44, 0.20, 1.0), 0.94, 0.26, "copper", 0.55)
    if any(k in n for k in ["turbine housing", "turbine inlet", "turbine outlet"]):
        return ("inconel_cast", (0.38, 0.26, 0.20, 1.0), 0.72, 0.58, "cast_iron", 0.62)
    if any(k in n for k in ["turbine wheel", "turbine blade", "heat shield"]):
        return ("inconel", (0.48, 0.42, 0.36, 1.0), 0.90, 0.32, "brushed_steel", 0.55)
    if any(k in n for k in ["journal bearing", "thrust bearing", "thrust washer", "yoke nut", "backseat bushing", "banjo", "grease fitting"]):
        return ("bronze", (0.79, 0.58, 0.25, 1.0), 0.92, 0.26, "brushed_steel", 0.72)
    if any(k in n for k in ["gasket", "seal", "packing", "hose", "belt", "spider", "wiper", "cable gland", "lining"]):
        return ("rubber", (0.12, 0.13, 0.15, 1.0), 0.03, 0.84, "rubber", 0.35)
    if "handwheel" in n:
        return ("handwheel", (0.72, 0.13, 0.12, 1.0), 0.18, 0.36, "painted_metal", 0.78)
    if any(k in n for k in ["belt guard", "coupling guard", "tightening bolt cover"]):
        return ("safety_yellow", (0.90, 0.64, 0.04, 1.0), 0.15, 0.34, "painted_metal", 0.80)
    if any(k in n for k in ["hot water inlet", "hot water outlet"]):
        return ("hot_port", (0.78, 0.24, 0.17, 1.0), 0.25, 0.42, "cast_iron", 0.78)
    if any(k in n for k in ["cold water inlet", "cold water outlet"]):
        return ("cold_port", (0.10, 0.44, 0.68, 1.0), 0.25, 0.42, "cast_iron", 0.78)
    if "piston rod" in n:
        return ("chrome", (0.93, 0.95, 0.97, 1.0), 0.98, 0.08, "brushed_steel", 0.40)
    if any(k in n for k in ["shaft", "stem", "gear", "pinion", "bearing", "bolt", "nut", "stud", "key", "tie rod", "actuator rod", "clamp", "piston", "connecting rod", "valve spool", "heat transfer plate", "start plate", "end plate", "carrying bar", "guiding bar", "compressor wheel", "compressor blade", "splitter blade", "impeller"]):
        return ("steel", (0.82, 0.85, 0.89, 1.0), 0.92, 0.24, "brushed_steel", 0.35)
    if any(k in n for k in ["compressor housing", "compressor inlet", "compressor backplate", "intercooler", "aftercooler"]):
        return ("aluminum", (0.76, 0.79, 0.83, 1.0), 0.88, 0.32, "cast_iron", 0.40)
    if any(k in n for k in ["display stand", "baseplate", "base frame", "base plate", "saddle plate", "foot"]):
        return ("stand", (0.14, 0.16, 0.19, 1.0), 0.30, 0.65, "cast_iron", 0.55)
    if any(k in n for k in ["air receiver", "oil tank", "separator"]):
        return ("tank", (0.14, 0.34, 0.54, 1.0), 0.28, 0.34, "painted_metal", 0.78)

    slug = os.path.splitext(model_filename)[0]
    return (f"enamel_{slug}", enamel, 0.36, 0.40, "painted_metal", 0.78)


def get_or_create_ao_group():
    name = "glTF Material Output"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    ng = bpy.data.node_groups.new(name, "ShaderNodeTree")
    ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def build_material(name, model_filename):
    preset_key, color, metallic, roughness, tex_folder, tint_strength = classify_part(name, model_filename)
    mat_name = f"PBR_{preset_key}"
    if mat_name in bpy.data.materials:
        return bpy.data.materials[mat_name]

    mat = bpy.data.materials.new(name=mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if color[3] < 1.0:
        bsdf.inputs["Alpha"].default_value = color[3]
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    if preset_key.startswith("enamel_") or preset_key in ("tank", "handwheel", "safety_yellow", "fluid_hot", "fluid_cold", "fluid_oil", "glass"):
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.55
            bsdf.inputs["Coat Roughness"].default_value = 0.22

    # Attach real CC0 photographed PBR image maps directly (100% glTF 2.0 exporter compatible!)
    if tex_folder:
        c_path = find_tex(tex_folder, ["color", "albedo", "diff"])
        r_path = find_tex(tex_folder, ["roughness", "rough"])
        n_path = find_tex(tex_folder, ["normalgl"]) or find_tex(tex_folder, ["normal"])
        m_path = find_tex(tex_folder, ["metalness", "metallic"])
        ao_path = find_tex(tex_folder, ["ambientocclusion", "ao"])

        if c_path:
            final_c_path = make_tinted_color_map(c_path, color, preset_key, tint_strength) if tint_strength > 0 else c_path
            tex_c = nt.nodes.new("ShaderNodeTexImage")
            tex_c.image = load_img(final_c_path, non_color=False)
            nt.links.new(tex_c.outputs["Color"], bsdf.inputs["Base Color"])

        if r_path:
            tex_r = nt.nodes.new("ShaderNodeTexImage")
            tex_r.image = load_img(r_path, non_color=True)
            nt.links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

        if m_path and preset_key not in ("rubber", "handwheel", "safety_yellow") and not preset_key.startswith("enamel_"):
            tex_m = nt.nodes.new("ShaderNodeTexImage")
            tex_m.image = load_img(m_path, non_color=True)
            nt.links.new(tex_m.outputs["Color"], bsdf.inputs["Metallic"])

        if n_path:
            tex_n = nt.nodes.new("ShaderNodeTexImage")
            tex_n.image = load_img(n_path, non_color=True)
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = 0.75
            nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

        if ao_path:
            tex_ao = nt.nodes.new("ShaderNodeTexImage")
            tex_ao.image = load_img(ao_path, non_color=True)
            gltf_out = nt.nodes.new("ShaderNodeGroup")
            gltf_out.node_tree = get_or_create_ao_group()
            nt.links.new(tex_ao.outputs["Color"], gltf_out.inputs["Occlusion"])

    return mat


def ensure_uvs(obj):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=0.25, correct_aspect=True, clip_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def process_glb(src_path):
    filename = os.path.basename(src_path)
    out_path = os.path.join(OUT_DIR, filename)
    print(f"\n=== Processing {filename} ===")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    print(f"  Found {len(meshes)} meshes")

    for obj in meshes:
        ensure_uvs(obj)

        # Smooth shading for curved industrial geometry (compatible across Blender 3.x/4.x/5.x)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.shade_smooth()
        except Exception:
            pass

        mat = build_material(obj.name, filename)
        obj.data.materials.clear()
        obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_apply=False,
    )
    mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"  Exported -> {out_path} ({mb:.2f} MB)")


def main():
    files = sorted(
        f for f in glob.glob(os.path.join(MODELS_DIR, "*.glb"))
        if "_legacy" not in os.path.basename(f)
    )
    if ONLY_MODEL:
        files = [f for f in files if os.path.basename(f) == ONLY_MODEL]
    if not files:
        print("No matching GLB files found.")
        return
    for f in files:
        process_glb(f)
    print("\nAll done! Next: node scripts/optimize-models.mjs && node scripts/sync-machines-to-unity.mjs")


if __name__ == "__main__":
    main()
