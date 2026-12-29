"""
Blender headless photorealistic PBR upgrade & Cycles baking pipeline for IndusXR CAD .glb models.

Upgrades raw CAD GLB assemblies for identical real-time rendering in Three.js (^0.160.0)
and Unity URP / glTFast (6.22.0):
  1. Preserves EVERY exact object/node name (keeps 7/7 component mapping in Web, Mobile & Unity).
  2. Adds subtle non-destructive edge geometry modifiers per mesh (applied on glTF export):
       - BEVEL (width=0.004 default, segments=2, limit_method='ANGLE', angle_limit=radians(30),
                use_clamp_overlap=True; optional auto-scale for mm-scale CAD assemblies)
       - WEIGHTED_NORMAL (mode='FACE_AREA', keep_sharp=True)
  3. Builds clean procedural industrial shaders with ZERO banned PaintedMetal015/"SECTOR 4B" maps
     and mixes subtle bare-metal edge wear (ShaderNodeBevel normal delta or Geometry>Pointiness)
     plus micro-noise breakup onto exposed edges of painted castings.
  4. Packs non-overlapping Smart-UV islands per material slot and bakes all 5 standard PBR maps
     with Cycles at 1024x1024 (standard) / 2048x2048 (hero painted castings):
       - AO         (Cycles AO pass -> glTF Material Output Occlusion)
       - Base Color (Cycles DIFFUSE color-only pass -> sRGB)
       - Roughness  (Cycles ROUGHNESS pass -> Non-Color)
       - Metallic   (Cycles EMIT proxy pass -> Non-Color; Cycles has no native METALLIC pass)
       - Normal     (Cycles TANGENT OpenGL normal pass -> Non-Color -> NormalMap)
  5. Strips all procedural nodes after baking, rewires flat ShaderNodeTexImage nodes into a
     clean glTF-compliant Principled BSDF, and exports .glb with export_apply=True.

Usage:
  blender --background --python scripts/blender-pbr-upgrade.py
  blender --background --python scripts/blender-pbr-upgrade.py -- --model electric_induction_motor.glb
  blender --background --python scripts/blender-pbr-upgrade.py -- --size 1024 --hero-size 2048 --ao-samples 32
  blender --background --python scripts/blender-pbr-upgrade.py -- --edge-mode pointiness --no-auto-scale-bevel
"""

import glob
import math
import os
import sys

try:
    import bpy  # type: ignore
    import bmesh  # type: ignore
except ImportError:
    bpy = None
    bmesh = None

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
ORIG_DIR = os.path.join(ROOT_DIR, "assets-pipeline", "originals")
MODELS_DIR = os.path.join(ROOT_DIR, "frontend", "public", "assets", "models")
OUT_DIR = os.path.join(ROOT_DIR, "assets-pipeline", "textured")
BAKE_DIR = os.path.join(ROOT_DIR, "assets-pipeline", "baked_blender")

# Authentic OEM industrial enamel body colors per machine file
MACHINE_PALETTES = {
    "electric_induction_motor.glb": {
        "body": (0.09, 0.34, 0.68, 1.0),    # ABB Industrial Blue
        "accent": (0.16, 0.21, 0.28, 1.0),  # Dark slate end-shields & terminal box
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "centrifugal_process_pump.glb": {
        "body": (0.04, 0.42, 0.48, 1.0),    # KSB Process Teal
        "accent": (0.18, 0.25, 0.34, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "rotary_screw_compressor.glb": {
        "body": (0.23, 0.30, 0.38, 1.0),    # Atlas Slate crankcase
        "accent": (0.10, 0.38, 0.66, 1.0),  # Receiver tank blue
        "fan": (0.15, 0.17, 0.20, 1.0),
    },
    "gearbox_assy.glb": {
        "body": (0.16, 0.28, 0.44, 1.0),    # SEW Steel-Blue
        "accent": (0.12, 0.18, 0.26, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "plate_heat_exchanger.glb": {
        "body": (0.08, 0.30, 0.62, 1.0),    # Alfa Laval Frame Blue
        "accent": (0.05, 0.22, 0.48, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "hydraulic_cylinder.glb": {
        "body": (0.82, 0.54, 0.06, 1.0),    # Industrial Yellow-Ochre
        "accent": (0.14, 0.28, 0.46, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "planetary_gearbox.glb": {
        "body": (0.26, 0.30, 0.36, 1.0),    # Gunmetal powder coat
        "accent": (0.16, 0.19, 0.24, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "gate_valve.glb": {
        "body": (0.24, 0.27, 0.32, 1.0),    # Ductile cast iron
        "accent": (0.18, 0.21, 0.25, 1.0),
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
    "synchronous_alternator.glb": {
        "body": (0.15, 0.22, 0.31, 1.0),    # Stamford Deep Navy-Grey
        "accent": (0.26, 0.31, 0.38, 1.0),
        "fan": (0.17, 0.19, 0.23, 1.0),
    },
    "turbocharger.glb": {
        "body": (0.68, 0.71, 0.76, 1.0),    # Cast Aluminum
        "accent": (0.28, 0.22, 0.19, 1.0),  # Heat-oxidized center/turbine
        "fan": (0.13, 0.15, 0.18, 1.0),
    },
}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

    def get_val(flag, default=None):
        if flag in argv:
            idx = argv.index(flag)
            if idx + 1 < len(argv):
                return argv[idx + 1]
        return default

    default_in = ORIG_DIR if os.path.isdir(ORIG_DIR) else MODELS_DIR
    return {
        "only_model": get_val("--model"),
        "std_size": int(get_val("--size", "1024")),
        "hero_size": int(get_val("--hero-size", "2048")),
        "bevel_width": float(get_val("--bevel-width", "0.004")),
        "bevel_segments": int(get_val("--bevel-segments", "2")),
        "auto_scale_bevel": "--no-auto-scale-bevel" not in argv,
        "edge_mode": get_val("--edge-mode", "bevel").lower(),
        "enable_edge_wear": "--no-edge-wear" not in argv,
        "ao_samples": int(get_val("--ao-samples", "32")),
        "input_dir": os.path.abspath(get_val("--input-dir", default_in)),
        "out_dir": os.path.abspath(get_val("--out-dir", OUT_DIR)),
        "bake_margin": int(get_val("--margin", "4")),
    }


def classify_part(raw_name, model_filename):
    """Returns material preset dictionary (zero PaintedMetal015/"SECTOR 4B" references)."""
    n = (raw_name or "").lower()
    slug = os.path.splitext(model_filename)[0]
    pal = MACHINE_PALETTES.get(
        model_filename,
        {
            "body": (0.17, 0.31, 0.46, 1.0),
            "accent": (0.22, 0.25, 0.30, 1.0),
            "fan": (0.13, 0.15, 0.18, 1.0),
        },
    )

    # Translucent process fluids & sight glasses (skip opaque Cycles baking)
    if "hot water channel" in n:
        return {"key": "fluid_hot", "color": (0.92, 0.27, 0.16, 0.62), "metallic": 0.0, "rough": 0.12, "bake": False}
    if "cold water channel" in n:
        return {"key": "fluid_cold", "color": (0.05, 0.66, 0.94, 0.62), "metallic": 0.0, "rough": 0.12, "bake": False}
    if any(k in n for k in ["hydraulic oil", "gear oil", "crankcase oil"]):
        return {"key": "fluid_oil", "color": (0.88, 0.60, 0.10, 0.72), "metallic": 0.0, "rough": 0.10, "bake": False}
    if "sight glass" in n:
        return {"key": "glass", "color": (0.86, 0.94, 1.0, 0.34), "metallic": 0.0, "rough": 0.05, "bake": False}

    # Solid industrial materials
    if any(k in n for k in ["coil", "winding", "damper", "armature"]):
        return {
            "key": "copper_winding", "color": (0.86, 0.42, 0.16, 1.0), "metallic": 0.96, "rough": 0.28,
            "rough_var": 0.08, "noise_scale": 60.0, "bump_str": 0.24, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in ["turbine housing", "turbine inlet", "turbine outlet"]):
        return {
            "key": "inconel_cast", "color": (0.34, 0.22, 0.17, 1.0), "metallic": 0.72, "rough": 0.72,
            "rough_var": 0.12, "noise_scale": 45.0, "bump_str": 0.36, "edge_wear": 0.35, "hero": True, "bake": True,
        }
    if any(k in n for k in ["turbine wheel", "turbine blade", "wastegate valve", "heat shield"]):
        return {
            "key": "inconel_machined", "color": (0.54, 0.46, 0.38, 1.0), "metallic": 0.95, "rough": 0.36,
            "rough_var": 0.09, "noise_scale": 80.0, "bump_str": 0.14, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "journal bearing", "thrust bearing", "thrust washer", "thrust collar", "wear ring",
        "yoke nut", "backseat bushing", "banjo", "grease fitting", "safety valve",
        "check valve", "drain valve", "drain plug", "level plug", "breather",
        "main output terminals", "pressure relief valve",
    ]):
        return {
            "key": "bronze_brass", "color": (0.82, 0.62, 0.24, 1.0), "metallic": 1.0, "rough": 0.28,
            "rough_var": 0.08, "noise_scale": 75.0, "bump_str": 0.14, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "gasket", "seal", "packing", "hose", "belt", "spider", "wiper",
        "cable gland", "lining", "intake air filter", "terminal block",
    ]):
        return {
            "key": "rubber_matte", "color": (0.10, 0.11, 0.13, 1.0), "metallic": 0.0, "rough": 0.90,
            "rough_var": 0.05, "noise_scale": 110.0, "bump_str": 0.26, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if "handwheel" in n:
        return {
            "key": "paint_red", "color": (0.72, 0.12, 0.11, 1.0), "metallic": 0.0, "rough": 0.48,
            "rough_var": 0.08, "noise_scale": 65.0, "bump_str": 0.15, "edge_wear": 0.42, "hero": False, "bake": True,
        }
    if any(k in n for k in ["belt guard", "coupling guard", "tightening bolt cover"]):
        return {
            "key": "paint_safety_yellow", "color": (0.89, 0.64, 0.05, 1.0), "metallic": 0.0, "rough": 0.50,
            "rough_var": 0.09, "noise_scale": 65.0, "bump_str": 0.14, "edge_wear": 0.40, "hero": False, "bake": True,
        }
    if "hot water inlet" in n or "hot water outlet" in n:
        return {
            "key": "paint_hot_port", "color": (0.76, 0.21, 0.14, 1.0), "metallic": 0.0, "rough": 0.56,
            "rough_var": 0.09, "noise_scale": 55.0, "bump_str": 0.18, "edge_wear": 0.36, "hero": False, "bake": True,
        }
    if "cold water inlet" in n or "cold water outlet" in n:
        return {
            "key": "paint_cold_port", "color": (0.07, 0.42, 0.70, 1.0), "metallic": 0.0, "rough": 0.56,
            "rough_var": 0.09, "noise_scale": 55.0, "bump_str": 0.18, "edge_wear": 0.36, "hero": False, "bake": True,
        }
    if any(k in n for k in ["piston rod", "coupling hub"]):
        return {
            "key": "chrome_mirror", "color": (0.90, 0.92, 0.95, 1.0), "metallic": 1.0, "rough": 0.12,
            "rough_var": 0.04, "noise_scale": 90.0, "bump_str": 0.06, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "bolt", "nut", "stud", "clamp", "screw",
        "stator core", "exciter stator", "lifting eye", "lifting lug",
        "rotating rectifier hub", "oil drain flange",
    ]):
        return {
            "key": "fastener_dark_steel", "color": (0.34, 0.37, 0.42, 1.0), "metallic": 0.92, "rough": 0.42,
            "rough_var": 0.08, "noise_scale": 80.0, "bump_str": 0.15, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    # Base frames & stands MUST precede gear/shaft/motor matches
    if any(k in n for k in ["display stand", "baseplate", "base frame", "base plate", "saddle plate", "foot"]):
        return {
            "key": "stand_cast_iron", "color": (0.16, 0.18, 0.21, 1.0), "metallic": 0.18, "rough": 0.74,
            "rough_var": 0.10, "noise_scale": 42.0, "bump_str": 0.34, "edge_wear": 0.38, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "shaft", "stem", "gear", "pinion", "bearing", "key", "tie rod", "actuator rod",
        "piston", "connecting rod", "valve spool", "valve plate", "reed valve",
        "heat transfer plate", "start plate", "end plate", "carrying bar", "guiding bar",
        "compressor wheel", "compressor blade", "splitter blade", "impeller", "rotor",
        "flexible coupling", "drive coupling", "coupling disc", "seat ring", "wedge (gate)",
        "planet carrier", "planet pin", "pulley", "discharge tube", "unloader tube",
        "suction pipe", "pressure pipe", "return pipe", "service (outlet) valve",
        "pressure gauge", "level and temperature gauge",
    ]):
        return {
            "key": "stainless_machined", "color": (0.79, 0.82, 0.86, 1.0), "metallic": 1.0, "rough": 0.36,
            "rough_var": 0.08, "noise_scale": 95.0, "bump_str": 0.16, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "compressor housing", "compressor inlet", "compressor backplate",
        "intercooler", "aftercooler", "manifold", "terminal box lid", "nameplate",
    ]):
        return {
            "key": "aluminum_cast", "color": (0.72, 0.75, 0.79, 1.0), "metallic": 0.92, "rough": 0.44,
            "rough_var": 0.08, "noise_scale": 70.0, "bump_str": 0.20, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in ["cooling fan", "fan blade"]):
        return {
            "key": f"polymer_fan_{slug}", "color": pal["fan"], "metallic": 0.0, "rough": 0.70,
            "rough_var": 0.08, "noise_scale": 80.0, "bump_str": 0.16, "edge_wear": 0.0, "hero": False, "bake": True,
        }
    if any(k in n for k in [
        "air receiver", "oil tank", "separator", "end shield", "terminal box", "fan cover",
        "inspection cover", "bonnet", "yoke", "pressure plate", "bearing housing",
    ]) or ("motor" in n and "casing" not in n and "housing" not in n and "frame" not in n and "pulley" not in n):
        return {
            "key": f"accent_{slug}", "color": pal["accent"], "metallic": 0.0, "rough": 0.56,
            "rough_var": 0.09, "noise_scale": 55.0, "bump_str": 0.20, "edge_wear": 0.32, "hero": False, "bake": True,
        }

    # Hero painted cast-iron body casing (2048px bake tier!)
    return {
        "key": f"body_{slug}", "color": pal["body"], "metallic": 0.0, "rough": 0.64,
        "rough_var": 0.10, "noise_scale": 52.0, "bump_str": 0.28, "edge_wear": 0.38, "hero": True, "bake": True,
    }


def mix_socket_pair(mix_node, data_type):
    """Blender 3.x / 4.x / 5.x safe socket lookup for ShaderNodeMix."""
    mix_node.data_type = data_type
    if data_type == "RGBA":
        return mix_node.inputs[6], mix_node.inputs[7], mix_node.outputs[2]
    return mix_node.inputs[2], mix_node.inputs[3], mix_node.outputs[0]


def get_or_create_ao_group():
    name = "glTF Material Output"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    ng = bpy.data.node_groups.new(name, "ShaderNodeTree")
    if hasattr(ng, "interface"):
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    else:
        ng.inputs.new("NodeSocketFloat", "Occlusion")
    return ng


def compute_bevel_width(obj, base_width, auto_scale):
    """Uses literal width=0.004 on meter-scale meshes; scales cleanly if CAD is in millimeters."""
    max_dim = max(obj.dimensions.x, obj.dimensions.y, obj.dimensions.z, 0.001)
    if auto_scale and max_dim > 20.0:
        # Engine-X CAD models are authored in millimeters (~200..2500 mm)
        return max(0.25, min(base_width * 1000.0 * 0.5, max_dim * 0.008))
    return min(base_width, max_dim * 0.08)


def count_mesh_tris(obj):
    if obj.type != "MESH" or not obj.data:
        return 0
    return sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)


def apply_bevel_and_weighted_normal(obj, args):
    """Welds split glTF vertices, then adds non-destructive BEVEL + WEIGHTED_NORMAL."""
    if obj.data.users > 1:
        obj.data = obj.data.copy()

    max_dim = max(obj.dimensions.x, obj.dimensions.y, obj.dimensions.z, 0.001)
    is_mm = args["auto_scale_bevel"] and max_dim > 20.0

    # glTF splits vertices along hard edges/UV seams; weld coincident vertices so BEVEL actually chamfers!
    if bmesh is not None and len(obj.data.vertices) > 0:
        bm = bmesh.new()
        try:
            bm.from_mesh(obj.data)
            weld_dist = 0.01 if is_mm else 0.0001
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld_dist)
            bm.to_mesh(obj.data)
            obj.data.update()
        finally:
            bm.free()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Apply smooth shading compatible with Blender 3.x / 4.x / 5.x
    try:
        bpy.ops.object.shade_smooth()
    except Exception:
        pass
    if hasattr(obj.data, "use_auto_smooth"):
        obj.data.use_auto_smooth = True
        obj.data.auto_smooth_angle = math.radians(35)

    bevel = obj.modifiers.new(name="CadEdgeBevel", type="BEVEL")
    bevel.width = compute_bevel_width(obj, args["bevel_width"], args["auto_scale_bevel"])
    bevel.segments = max(1, args["bevel_segments"])
    bevel.limit_method = "ANGLE"
    bevel.angle_limit = math.radians(30)
    bevel.use_clamp_overlap = True

    wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
    wn.mode = "FACE_AREA"
    wn.keep_sharp = True
    return bevel.width


def build_procedural_material(preset, args, bevel_radius, coord_scale=1.0):
    """Builds the rich Cycles shader (unit-scaled noise breakup + bump + bare-metal edge wear)."""
    mat_name = f"PBR_{preset['key']}"
    if mat_name in bpy.data.materials:
        return bpy.data.materials[mat_name]

    mat = bpy.data.materials.new(name=mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if not preset["bake"]:
        bsdf.inputs["Base Color"].default_value = preset["color"]
        bsdf.inputs["Metallic"].default_value = preset["metallic"]
        bsdf.inputs["Roughness"].default_value = preset["rough"]
        if preset["color"][3] < 1.0:
            bsdf.inputs["Alpha"].default_value = preset["color"][3]
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
        return mat

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    coord_vec = nt.nodes.new("ShaderNodeVectorMath")
    coord_vec.operation = "SCALE"
    coord_vec.inputs["Scale"].default_value = coord_scale  # 0.001 for mm-scale Engine-X CAD!
    nt.links.new(tex_coord.outputs["Object"], coord_vec.inputs[0])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = preset["noise_scale"]
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(coord_vec.outputs["Vector"], noise.inputs["Vector"])

    # Macro grime / tonal breakup noise
    grime = nt.nodes.new("ShaderNodeTexNoise")
    grime.inputs["Scale"].default_value = max(6.0, preset["noise_scale"] * 0.14)
    grime.inputs["Detail"].default_value = 5.0
    nt.links.new(coord_vec.outputs["Vector"], grime.inputs["Vector"])

    # Base color with subtle tonal breakup
    r, g, b, _ = preset["color"]
    dark_col = (r * 0.78, g * 0.78, b * 0.78, 1.0)
    light_col = (min(1.0, r * 1.12), min(1.0, g * 1.12), min(1.0, b * 1.12), 1.0)
    col_mix = nt.nodes.new("ShaderNodeMix")
    c_a, c_b, c_out = mix_socket_pair(col_mix, "RGBA")
    c_a.default_value = dark_col
    c_b.default_value = light_col
    nt.links.new(grime.outputs["Fac"], col_mix.inputs["Factor"])

    # Roughness variation around target physics range
    r_min = max(0.04, preset["rough"] - preset["rough_var"])
    r_max = min(0.98, preset["rough"] + preset["rough_var"])
    r_map = nt.nodes.new("ShaderNodeMapRange")
    r_map.inputs["From Min"].default_value = 0.25
    r_map.inputs["From Max"].default_value = 0.75
    r_map.inputs["To Min"].default_value = r_min
    r_map.inputs["To Max"].default_value = r_max
    nt.links.new(noise.outputs["Fac"], r_map.inputs["Value"])

    # Micro-detail bump -> Normal
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = preset["bump_str"]
    bump.inputs["Distance"].default_value = max(0.0005, bevel_radius * 0.25)
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Procedural bare-metal edge wear on painted castings
    wear_strength = preset.get("edge_wear", 0.0) if args["enable_edge_wear"] else 0.0
    if wear_strength > 0.0:
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        ramp = nt.nodes.new("ShaderNodeValToRGB")

        if args["edge_mode"] == "pointiness":
            ramp.color_ramp.elements[0].position = 0.505
            ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            ramp.color_ramp.elements[1].position = 0.555
            ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
            nt.links.new(geom.outputs["Pointiness"], ramp.inputs["Fac"])
        else:
            # Default: ShaderNodeBevel normal delta catches crisp 90-degree flat CAD edges reliably!
            bev = nt.nodes.new("ShaderNodeBevel")
            bev.samples = 8
            bev.inputs["Radius"].default_value = max(bevel_radius * 2.5, 0.006)
            dot = nt.nodes.new("ShaderNodeVectorMath")
            dot.operation = "DOT_PRODUCT"
            nt.links.new(bev.outputs["Normal"], dot.inputs[0])
            nt.links.new(geom.outputs["Normal"], dot.inputs[1])

            inv = nt.nodes.new("ShaderNodeMath")
            inv.operation = "SUBTRACT"
            inv.inputs[0].default_value = 1.0
            nt.links.new(dot.outputs["Value"], inv.inputs[1])

            ramp.color_ramp.elements[0].position = 0.04
            ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            ramp.color_ramp.elements[1].position = 0.24
            ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
            nt.links.new(inv.outputs["Value"], ramp.inputs["Fac"])

        # Break up uniform rim wear with noise so chipping looks organic
        wear_mul = nt.nodes.new("ShaderNodeMath")
        wear_mul.operation = "MULTIPLY"
        nt.links.new(ramp.outputs["Color"], wear_mul.inputs[0])
        nt.links.new(grime.outputs["Fac"], wear_mul.inputs[1])

        wear_scale = nt.nodes.new("ShaderNodeMath")
        wear_scale.operation = "MULTIPLY"
        wear_scale.use_clamp = True
        wear_scale.inputs[1].default_value = wear_strength * 2.2
        nt.links.new(wear_mul.outputs["Value"], wear_scale.inputs[0])

        # Blend Base Color -> exposed bare steel
        worn_col = nt.nodes.new("ShaderNodeMix")
        wc_a, wc_b, wc_out = mix_socket_pair(worn_col, "RGBA")
        wc_b.default_value = (0.74, 0.77, 0.81, 1.0)
        nt.links.new(wear_scale.outputs["Value"], worn_col.inputs["Factor"])
        nt.links.new(c_out, wc_a)
        nt.links.new(wc_out, bsdf.inputs["Base Color"])

        # Blend Metallic -> 0.95 bare steel
        worn_met = nt.nodes.new("ShaderNodeMix")
        wm_a, wm_b, wm_out = mix_socket_pair(worn_met, "FLOAT")
        wm_a.default_value = preset["metallic"]
        wm_b.default_value = 0.95
        nt.links.new(wear_scale.outputs["Value"], worn_met.inputs["Factor"])
        nt.links.new(wm_out, bsdf.inputs["Metallic"])

        # Blend Roughness -> 0.30 brushed bare steel
        worn_rgh = nt.nodes.new("ShaderNodeMix")
        wr_a, wr_b, wr_out = mix_socket_pair(worn_rgh, "FLOAT")
        wr_b.default_value = 0.30
        nt.links.new(wear_scale.outputs["Value"], worn_rgh.inputs["Factor"])
        nt.links.new(r_map.outputs["Result"], wr_a)
        nt.links.new(wr_out, bsdf.inputs["Roughness"])
    else:
        nt.links.new(c_out, bsdf.inputs["Base Color"])
        bsdf.inputs["Metallic"].default_value = preset["metallic"]
        nt.links.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])

    return mat


def pack_non_overlapping_uvs(objs):
    """Packs non-overlapping Smart-UV islands per material slot group so Cycles bakes never bleed."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
        o.data.uv_layers.active = o.data.uv_layers[0]
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def make_bake_image(name, size, filepath, non_color=False):
    img = bpy.data.images.new(name=name, width=size, height=size, alpha=False)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    img.filepath_raw = filepath
    img.file_format = "PNG"
    return img


def set_active_bake_target(mat, img):
    nt = mat.node_tree
    target = nt.nodes.get("__BAKE_TARGET__")
    if target is None:
        target = nt.nodes.new("ShaderNodeTexImage")
        target.name = "__BAKE_TARGET__"
    target.image = img
    for node in nt.nodes:
        node.select = False
    target.select = True
    nt.nodes.active = target
    return target


def bake_material_slot(objs, mat, preset, model_slug, args):
    """Bakes AO, Base Color, Roughness, Metallic (EMIT proxy), and Tangent Normal to flat PNGs."""
    size = args["hero_size"] if preset.get("hero") else args["std_size"]
    slot_dir = os.path.join(BAKE_DIR, model_slug)
    os.makedirs(slot_dir, exist_ok=True)
    key = preset["key"]
    margin = args["bake_margin"]

    print(f"    Baking slot '{mat.name}' ({len(objs)} meshes, {size}x{size})...")
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = False
    scene.render.bake.margin = margin
    scene.render.bake.use_clear = True

    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if bsdf is None or out is None:
        return

    paths = {
        "base": os.path.join(slot_dir, f"{key}_baseColor.png"),
        "rough": os.path.join(slot_dir, f"{key}_roughness.png"),
        "metal": os.path.join(slot_dir, f"{key}_metallic.png"),
        "normal": os.path.join(slot_dir, f"{key}_normal.png"),
        "ao": os.path.join(slot_dir, f"{key}_ao.png"),
    }

    img_base = make_bake_image(f"{key}_base", size, paths["base"], non_color=False)
    img_rough = make_bake_image(f"{key}_rough", size, paths["rough"], non_color=True)
    img_metal = make_bake_image(f"{key}_metal", size, paths["metal"], non_color=True)
    img_normal = make_bake_image(f"{key}_normal", size, paths["normal"], non_color=True)
    img_ao = make_bake_image(f"{key}_ao", size, paths["ao"], non_color=True)

    # Helper: Cycles' DIFFUSE pass multiplies Base Color by (1 - Metallic), turning bare metals BLACK!
    # Baking via ShaderNodeEmission bypasses metallic attenuation and preserves exact linear->sRGB F0 albedo.
    def bake_socket_via_emit(src_socket, target_img):
        emit = nt.nodes.new("ShaderNodeEmission")
        if src_socket.is_linked:
            nt.links.new(src_socket.links[0].from_socket, emit.inputs["Color"])
        else:
            val = src_socket.default_value
            if isinstance(val, (int, float)):
                emit.inputs["Color"].default_value = (val, val, val, 1.0)
            else:
                emit.inputs["Color"].default_value = tuple(val)
        old_surf = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].is_linked else None
        nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
        set_active_bake_target(mat, target_img)
        bpy.ops.object.bake(type="EMIT", margin=margin)
        target_img.save()
        if old_surf is not None:
            nt.links.new(old_surf, out.inputs["Surface"])
        nt.nodes.remove(emit)

    # 1. Base Color (EMIT proxy so metallic=1.0 metals bake true F0 color, never black!)
    scene.cycles.samples = 4
    bake_socket_via_emit(bsdf.inputs["Base Color"], img_base)

    # 2. Roughness (includes worn bare-metal smooth rims!)
    set_active_bake_target(mat, img_rough)
    bpy.ops.object.bake(type="ROUGHNESS", margin=margin)
    img_rough.save()

    # 3. Metallic (EMIT proxy — Cycles has NO native METALLIC bake pass!)
    bake_socket_via_emit(bsdf.inputs["Metallic"], img_metal)

    # 4. Tangent-space OpenGL Normal Map
    scene.cycles.samples = 8
    set_active_bake_target(mat, img_normal)
    scene.render.bake.normal_space = "TANGENT"
    scene.render.bake.normal_r = "POS_X"
    scene.render.bake.normal_g = "POS_Y"
    scene.render.bake.normal_b = "POS_Z"
    bpy.ops.object.bake(type="NORMAL", margin=margin)
    img_normal.save()

    # 5. Real 3D Ambient Occlusion (bolt recesses, panel seams, inner corners!)
    scene.cycles.samples = args["ao_samples"]
    set_active_bake_target(mat, img_ao)
    bpy.ops.object.bake(type="AO", margin=margin)
    img_ao.save()

    # Rebuild pure glTF-compliant flat Principled BSDF (ZERO procedural nodes left!)
    nt.nodes.clear()
    new_out = nt.nodes.new("ShaderNodeOutputMaterial")
    new_bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(new_bsdf.outputs["BSDF"], new_out.inputs["Surface"])

    def wire_img(img, colorspace, target_socket):
        img.colorspace_settings.name = colorspace
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.links.new(node.outputs["Color"], target_socket)
        return node

    wire_img(img_base, "sRGB", new_bsdf.inputs["Base Color"])
    wire_img(img_rough, "Non-Color", new_bsdf.inputs["Roughness"])
    wire_img(img_metal, "Non-Color", new_bsdf.inputs["Metallic"])

    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 1.0
    wire_img(img_normal, "Non-Color", nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], new_bsdf.inputs["Normal"])

    gltf_out = nt.nodes.new("ShaderNodeGroup")
    gltf_out.node_tree = get_or_create_ao_group()
    wire_img(img_ao, "Non-Color", gltf_out.inputs["Occlusion"])


def process_glb(src_path, args):
    filename = os.path.basename(src_path)
    slug = os.path.splitext(filename)[0]
    os.makedirs(args["out_dir"], exist_ok=True)
    out_path = os.path.join(args["out_dir"], filename)
    print(f"\n=== Processing {filename} (input: {src_path}) ===")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    # Preserve Engine-X CAD clearance fix on MACHINE-003 Belt guard when reading from originals/
    if filename == "rotary_screw_compressor.glb" and os.path.abspath(os.path.dirname(src_path)) == os.path.abspath(ORIG_DIR):
        for obj in bpy.context.scene.objects:
            if obj.name.lower() == "belt guard":
                obj.location.x -= 52.0

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    orig_tris = sum(count_mesh_tris(o) for o in meshes)
    scene_max_dim = max(
        (max(o.dimensions.x, o.dimensions.y, o.dimensions.z) for o in meshes),
        default=1.0,
    )
    coord_scale = 0.001 if (args["auto_scale_bevel"] and scene_max_dim > 20.0) else 1.0
    print(f"  Found {len(meshes)} meshes | ORIG_TRIS: {orig_tris} | maxDim: {scene_max_dim:.1f} | coordScale: {coord_scale}")

    slot_groups = {}  # mat_name -> (mat, preset, [objs])
    for obj in meshes:
        bevel_radius = apply_bevel_and_weighted_normal(obj, args)
        preset = classify_part(obj.name, filename)
        mat = build_procedural_material(preset, args, bevel_radius, coord_scale=coord_scale)
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        if preset["bake"]:
            entry = slot_groups.setdefault(mat.name, (mat, preset, []))
            entry[2].append(obj)

    for mat_name, (mat, preset, objs) in slot_groups.items():
        pack_non_overlapping_uvs(objs)
        bake_material_slot(objs, mat, preset, slug, args)

    # Evaluate modifier stack triangle count to confirm BEVEL actually added chamfers
    depsgraph = bpy.context.evaluated_depsgraph_get()
    baked_tris = 0
    for obj in meshes:
        eval_obj = obj.evaluated_get(depsgraph)
        eval_mesh = eval_obj.to_mesh()
        baked_tris += sum(max(0, len(p.vertices) - 2) for p in eval_mesh.polygons)
        eval_obj.to_mesh_clear()
    print(f"  GEOM_CHECK: ORIG_TRIS={orig_tris} -> BAKED_TRIS={baked_tris} (+{baked_tris - orig_tris})")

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
        export_apply=True,  # Applies Bevel + WeightedNormal into exported GLB geometry!
    )
    mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"  Exported -> {out_path} ({mb:.2f} MB)")


def main():
    if bpy is None:
        raise RuntimeError(
            "This script must run inside Blender: "
            "blender --background --python scripts/blender-pbr-upgrade.py"
        )
    args = parse_args()
    files = sorted(
        f for f in glob.glob(os.path.join(args["input_dir"], "*.glb"))
        if "_legacy" not in os.path.basename(f)
    )
    if args["only_model"]:
        wanted = {m.strip() for m in args["only_model"].split(",") if m.strip()}
        files = [f for f in files if os.path.basename(f) in wanted]
    if not files:
        print(f"No matching GLB files found in {args['input_dir']}.")
        return
    for f in files:
        process_glb(f, args)
    print("\nAll done! Next: copy reviewed GLBs to frontend/public/assets/models/ && node scripts/sync-machines-to-unity.mjs")


if __name__ == "__main__":
    main()
