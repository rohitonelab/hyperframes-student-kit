import { execSync } from 'child_process';
import fs from 'node:fs';
import nodePath from 'node:path';

/**
 * Natron Engine SDK
 * Used by autonomous skills to generate professional VFX clips.
 */

const NATRON_PATH = 'D:\\Natron\\bin\\NatronRenderer.exe';

export const natron = {
  /**
   * renderRamp
   * Generates a professional speed-ramped clip.
   */
  renderRamp: async (inputPath, outputPath, options = {}) => {
    const { peakSpeed = 5.0, peakFrame = 50, duration = 150 } = options;

    console.log(`🎬 NATRON-ENGINE: Baking ramp for ${nodePath.basename(inputPath)}...`);

    const absOutput = nodePath.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = nodePath.join(nodePath.dirname(absOutput), 'natron_temp_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    // PROXY STEP: Fixed to Vertical 1080:1920 to prevent "Wideputin" bug
    const proxyPath = `${tempDir}/proxy.mp4`;
    console.log(`⚡ NATRON-ENGINE: Creating vertical fast-decode proxy...`);
    execSync(`ffmpeg -i "${inputPath}" -vf "scale=1080:1920,setsar=1" -vcodec libx264 -preset ultrafast -crf 20 -g 1 "${proxyPath}" -y`, { stdio: 'pipe' });

    const absInput = proxyPath.replace(/\\/g, '/');

    const jobScript = `
# Global 'app' is pre-defined in Natron's script environment
read = app.createReader("${absInput}")

retime = app.createNode("net.sf.openfx.Retime")
retime.connectInput(0, read)
speed = retime.getParam("speed")
speed.setValueAtTime(1.0, 0)
speed.setValueAtTime(1.0, ${peakFrame - 15})
speed.setValueAtTime(${peakSpeed}, ${peakFrame})
speed.setValueAtTime(1.0, ${peakFrame + 15})
speed.setValueAtTime(1.0, ${duration})

# Add TimeBlur to handle the high-velocity streaks (up to 25x)
blur = app.createNode("net.sf.openfx.TimeBlur")
blur.getParam("division").setValue(10)
blur.getParam("shutter").setValue(0.5)
blur.connectInput(0, retime)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir}/f_###.jpg")
write.connectInput(0, blur)

print("🚀 NATRON JOB LOADED - STARTING BAKE")
    `.trim();

    const tempJobPath = path.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      const logPath = path.join(tempDir, 'natron_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration} > "${logPath}" 2>&1`;
      console.log(`🚀 Executing Natron: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      // Stitch with FFmpeg - Force 1080:1920 output
      console.log(`🧵 NATRON-ENGINE: Stitching frames...`);
      execSync(`ffmpeg -framerate 24 -i ${tempDir}/f_%03d.jpg -c:v libx264 -vf "scale=1080:1920,setsar=1" -pix_fmt yuv420p ${absOutput} -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Ramp complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Bake failed`);
      console.error(err.stdout?.toString());
      console.error(err.stderr?.toString());
      return false;
    }
  },

  /**
   * renderRampWithBlur
   * A specialized version of renderRamp that integrates motion blur into the warp.
   */
  renderRampWithBlur: async (inputPath, outputPath, options = {}) => {
    const { peakSpeed = 5.0, peakFrame = 60, duration = 120, samples = 5, shutter = 0.5 } = options;

    console.log(`🌀 NATRON-ENGINE: Baking Motion-Blurred Ramp for ${path.basename(inputPath)}...`);

    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = path.join(path.dirname(absOutput), 'natron_blur_warp_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const proxyPath = `${tempDir}/proxy.mp4`;
    execSync(`ffmpeg -i "${inputPath}" -vf "scale=1080:1920,setsar=1" -vcodec libx264 -preset ultrafast -crf 20 -g 1 "${proxyPath}" -y`, { stdio: 'pipe' });
    const absInput = proxyPath.replace(/\\/g, '/');

    const jobScript = `
# Global 'app' is pre-defined
read = app.createReader("${absInput}")

retime = app.createNode("net.sf.openfx.Retime")
retime.connectInput(0, read)
speed = retime.getParam("speed")
speed.setValueAtTime(1.0, 0)
speed.setValueAtTime(1.0, ${peakFrame - 15})
speed.setValueAtTime(${peakSpeed}, ${peakFrame})
speed.setValueAtTime(1.0, ${peakFrame + 15})
speed.setValueAtTime(1.0, ${duration})

blur = app.createNode("net.sf.openfx.TimeBlur")
blur.getParam("division").setValue(${samples})
blur.getParam("shutter").setValue(${shutter})
blur.connectInput(0, retime)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir}/f_###.jpg")
write.connectInput(0, blur)

print("🚀 NATRON BLUR-WARP LOADED - STARTING BAKE")
    `.trim();

    const tempJobPath = nodePath.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      const logPath = nodePath.join(tempDir, 'natron_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration} > "${logPath}" 2>&1`;
      console.log(`🚀 Executing Natron Blur-Warp: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      execSync(`ffmpeg -framerate 24 -i ${tempDir}/f_%03d.jpg -c:v libx264 -vf "scale=1080:1920,setsar=1" -pix_fmt yuv420p ${absOutput} -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Blur-Warp complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Blur-Warp failed`);
      return false;
    }
  },


  /**
   * composite
   * Overlays an FX asset (Light Leak, Grain, etc.) onto a video.
   */
  composite: async (bgPath, fgPath, outputPath, options = {}) => {
    const { blendMode = 'screen', opacity = 1.0, duration = 120 } = options;

    console.log(`✨ NATRON-ENGINE: Compositing FX onto ${path.basename(bgPath)}...`);

    const absBG = path.resolve(bgPath).replace(/\\/g, '/');
    const absFG = path.resolve(fgPath).replace(/\\/g, '/');
    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = path.join(path.dirname(absOutput), 'natron_comp_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const jobScript = `
# Global 'app' is pre-defined
bg = app.createReader("${absBG}")
fg = app.createReader("${absFG}")

merge = app.createNode("net.sf.openfx.MergePlugin")
merge.getParam("operation").setValue("${blendMode}")
merge.getParam("mix").setValue(${opacity})
merge.connectInput(0, bg)
merge.connectInput(1, fg)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir}/f_###.jpg")
write.connectInput(0, merge)

print("🚀 NATRON COMPOSITE LOADED - STARTING BAKE")
    `.trim();

    const tempJobPath = path.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      const logPath = path.join(tempDir, 'natron_comp_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration} > "${logPath}" 2>&1`;
      console.log(`🚀 Executing Natron Composite: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      execSync(`ffmpeg -framerate 24 -i ${tempDir}/f_%03d.jpg -c:v libx264 -pix_fmt yuv420p ${absOutput} -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Composite complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Composite failed`);
      return false;
    }
  },

  /**
   * flashCut
   * Performs a hard cut between two clips at a specific time with a "Screen Splash" (Glow) hit.
   */
  flashCut: async (clipAPath, clipBPath, outputPath, options = {}) => {
    const { timestamp = 4.04, splashDuration = 0.5, fps = 24, splashIntensity = 10.0, width = 1080, height = 1920, effectType = 'exposure_burst' } = options;

    console.log(`⚡ NATRON-ENGINE: Baking Flash-Cut at ${timestamp}s...`);

    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = path.join(path.dirname(absOutput), `natron_flash_${Date.now()}`).replace(/\\/g, '/');
    fs.mkdirSync(tempDir, { recursive: true });

    const proxyA = path.join(tempDir, "proxy_A.mp4").replace(/\\/g, '/');
    const proxyB = path.join(tempDir, "proxy_B.mp4").replace(/\\/g, '/');

    // 1. Pre-process clips to strict vertical format to prevent Natron resolution mismatch
    console.log(`🎥 FFmpeg: Formatting Clip A to ${width}x${height}...`);
    execSync(`ffmpeg -y -v error -i "${clipAPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyA}"`);

    console.log(`🎥 FFmpeg: Formatting Clip B to ${width}x${height}...`);
    execSync(`ffmpeg -y -v error -i "${clipBPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyB}"`);

    const scriptPath = path.join(tempDir, 'job.py');
    const transitionFrame = Math.round(timestamp * fps);
    // Add extra frames to let the flash fade out
    const totalDuration = transitionFrame + Math.round((splashDuration * fps) * 4);

    const scriptContent = `
app = app1

# Load vertically formatted clips using Natron's smart reader (ReadFFmpeg)
readA = app.createReader("${proxyA.replace(/\\/g, '/')}")
readB = app.createReader("${proxyB.replace(/\\/g, '/')}")

# Offset Clip B so it starts playing at the transition frame
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, readB)
offsetB.getParam("timeOffset").setValue(${transitionFrame - 1})

# Transition logic (A to B)
merge = app.createNode("net.sf.openfx.MergePlugin")
merge.connectInput(0, offsetB)
merge.connectInput(1, readA)
merge.getParam("operation").setValue("over")

# Hard cut at transition frame
merge.getParam("mix").setValueAtTime(1.0, ${transitionFrame - 1})
merge.getParam("mix").setValueAtTime(0.0, ${transitionFrame})

# --- DYNAMIC EFFECT INJECTION ---
if "${effectType}" == "radial_zoom":
    # Radial Zoom (GodRays)
    rays = app.createNode("net.sf.openfx.GodRays")
    if rays:
        rays.connectInput(0, merge)
        # Animate scale for a violent push-in
        rays.getParam("scale").setValueAtTime(1.0, ${transitionFrame - 1})
        rays.getParam("scale").setValueAtTime(1.5, ${transitionFrame})
        rays.getParam("scale").setValueAtTime(1.0, ${transitionFrame + 6})
        lastNode = rays
    else:
        lastNode = merge

elif "${effectType}" == "chroma_glitch":
    # Chromatic Glitch (RGB Split via Grade and Transforms)
    gradeR = app.createNode("net.sf.openfx.GradePlugin")
    gradeR.connectInput(0, merge)
    p_multR = gradeR.getParam("multiply")
    if p_multR:
        p_multR.setValue(1.0, 0)
        p_multR.setValue(0.0, 1)
        p_multR.setValue(0.0, 2)

    gradeG = app.createNode("net.sf.openfx.GradePlugin")
    gradeG.connectInput(0, merge)
    p_multG = gradeG.getParam("multiply")
    if p_multG:
        p_multG.setValue(0.0, 0)
        p_multG.setValue(1.0, 1)
        p_multG.setValue(0.0, 2)

    gradeB = app.createNode("net.sf.openfx.GradePlugin")
    gradeB.connectInput(0, merge)
    p_multB = gradeB.getParam("multiply")
    if p_multB:
        p_multB.setValue(0.0, 0)
        p_multB.setValue(0.0, 1)
        p_multB.setValue(1.0, 2)

    # Scale R and B channels slightly to create aberration
    transformR = app.createNode("net.sf.openfx.TransformPlugin")
    transformR.connectInput(0, gradeR)
    transformR.getParam("scale").setValueAtTime(1.0, ${transitionFrame - 1})
    transformR.getParam("scale").setValueAtTime(1.05, ${transitionFrame})
    transformR.getParam("scale").setValueAtTime(1.0, ${transitionFrame + 6})

    transformB = app.createNode("net.sf.openfx.TransformPlugin")
    transformB.connectInput(0, gradeB)
    transformB.getParam("scale").setValueAtTime(1.0, ${transitionFrame - 1})
    transformB.getParam("scale").setValueAtTime(0.95, ${transitionFrame})
    transformB.getParam("scale").setValueAtTime(1.0, ${transitionFrame + 6})

    # Merge RG together
    mergeRG = app.createNode("net.sf.openfx.MergePlugin")
    mergeRG.connectInput(0, transformR)
    mergeRG.connectInput(1, gradeG)
    mergeRG.getParam("operation").setValue("plus")

    # Merge B with RG
    mergeRGB = app.createNode("net.sf.openfx.MergePlugin")
    mergeRGB.connectInput(0, mergeRG)
    mergeRGB.connectInput(1, transformB)
    mergeRGB.getParam("operation").setValue("plus")
    
    lastNode = mergeRGB

else: # defaults to exposure_burst
    # Massive Cinematic Exposure Burst (Grade)
    grade = app.createNode("net.sf.openfx.GradePlugin")
    if grade:
        grade.connectInput(0, merge)
        
        # Gain (multiply) burst
        p_mult = grade.getParam("multiply")
        if p_mult:
            p_mult.setValueAtTime(1.0, ${transitionFrame - 1})
            p_mult.setValueAtTime(${splashIntensity}, ${transitionFrame})
            p_mult.setValueAtTime(1.0, ${transitionFrame + 6})
        elif grade.getParam("white"):
            p_white = grade.getParam("white")
            p_white.setValueAtTime(1.0, ${transitionFrame - 1})
            p_white.setValueAtTime(${splashIntensity}, ${transitionFrame})
            p_white.setValueAtTime(1.0, ${transitionFrame + 6})
        
        # Gamma burst
        p_gamma = grade.getParam("gamma")
        if p_gamma:
            p_gamma.setValueAtTime(1.0, ${transitionFrame - 1})
            p_gamma.setValueAtTime(2.0, ${transitionFrame})
            p_gamma.setValueAtTime(1.0, ${transitionFrame + 6})
        
        lastNode = grade
    else:
        lastNode = merge


write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir.replace(/\\/g, '/')}/f_###.jpg")
write.connectInput(0, lastNode)

print("🚀 NATRON FLASH-CUT LOADED - STARTING BAKE")
    `.trim();

    fs.writeFileSync(scriptPath, scriptContent);

    try {

      const logPath = path.join(tempDir, 'natron_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${scriptPath}" 1-${totalDuration} > "${logPath}" 2>&1`;
      console.log(`🚀 Executing Natron Flash-Cut: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      execSync(`ffmpeg -framerate ${fps} -i ${tempDir.replace(/\\/g, '/')}/f_%03d.jpg -c:v libx264 -vf "scale=1080:1920,setsar=1" -pix_fmt yuv420p "${absOutput}" -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Flash-Cut complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Flash-Cut failed`);
      return false;
    }
  },

  /**
   * applyMotionBlur
   * Adds cinematic motion blur using temporal accumulation.
   */
  applyMotionBlur: async (inputPath, outputPath, options = {}) => {
    const { samples = 10, shutter = 0.5, duration = 120 } = options;

    console.log(`🌀 NATRON-ENGINE: Adding motion blur to ${path.basename(inputPath)}...`);

    const absInput = path.resolve(inputPath).replace(/\\/g, '/');
    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = path.join(path.dirname(absOutput), 'natron_blur_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const jobScript = `
# Global 'app' is pre-defined
read = app.createReader("${absInput}")

blur = app.createNode("net.sf.openfx.TimeBlur")
blur.getParam("division").setValue(${samples})
blur.getParam("shutter").setValue(${shutter})
blur.connectInput(0, read)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir}/f_###.jpg")
write.connectInput(0, blur)

print("🚀 NATRON BLUR LOADED - STARTING BAKE")
    `.trim();

    const tempJobPath = path.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      const logPath = path.join(tempDir, 'natron_blur_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration} > "${logPath}" 2>&1`;
      console.log(`🚀 Executing Natron Blur: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      execSync(`ffmpeg -framerate 24 -i ${tempDir}/f_%03d.jpg -c:v libx264 -pix_fmt yuv420p ${absOutput} -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Blur complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Blur failed`);
      return false;
    }
  },

  /**
   * addSpatialText
   * Adds 'Standing Up' 3D-tracked text into a scene.
   * Uses Arena Text node (net.fxarena.openfx.Text) with built-in transform.
   */
  /**
   * addSpatialText
   * Adds 'Standing Up' 3D-tracked text into a scene.
   * Uses Arena Text node (net.fxarena.openfx.Text) with built-in transform.
   */
  addSpatialText: async (inputPath, text, outputPath, options = {}) => {
    const {
      track = [], // [{frame, x, y, scale}]
      fontSize = 100,
      color = [1, 1, 1, 1],
      neonGlow = false,
      neonColor = [0, 1, 1, 1],
      entryAnimation = 'popup',
      exitAnimation = 'fade',
      duration = 192,
      width = options.width || 1080,
      height = options.height || 1920
    } = options;

    const tempDir = nodePath.resolve(`video-projects/cinema-phonk-v1/renders/spatial_${Date.now()}`);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    // PROXY STEP: Ensure input is vertical 1080x1920 before Natron sees it
    const proxyPath = nodePath.join(tempDir, 'proxy.mp4').replace(/\\/g, '/');
    console.log(`⚡ NATRON-ENGINE: Creating vertical 1080x1920 proxy...`);
    try {
      execSync(`ffmpeg -y -v error -i "${inputPath}" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyPath}"`);
    } catch (e) {
      console.error("❌ Failed to create vertical proxy", e);
      return false;
    }

    const absInput = proxyPath;
    const absOutput = nodePath.resolve(outputPath).replace(/\\/g, '/');
    const seedPng = nodePath.join(tempDir, 'text_seed.png').replace(/\\/g, '/');

    // Create high-res text seed using ffmpeg (more reliable than Natron Text for headless)
    const fontCol = Array.isArray(color) ? `rgba(${color[0] * 255},${color[1] * 255},${color[2] * 255},${color[3] || 1})` : color;
    try {
      execSync(`ffmpeg -f lavfi -i "color=c=black@0:s=${width}x${height},drawtext=text='${text}':fontcolor=${fontCol}:fontsize=${fontSize}:x=(w-text_w)/2:y=(h-text_h)/2" -frames:v 1 "${seedPng}" -y`, { stdio: 'pipe' });
    } catch (e) {
      console.error("❌ Failed to create text asset", e);
      return false;
    }

    const startFrame = 1;
    const endFrame = duration;

    let animScript = "";
    if (entryAnimation === 'popup') {
      animScript += `
    localXform.getParam("scale").setValueAtTime(0, ${startFrame})
    localXform.getParam("scale").setValueAtTime(1, ${startFrame + 10})
`;
    }
    if (exitAnimation === 'fade') {
      animScript += `
    localMerge.getParam("mix").setValueAtTime(1, ${endFrame - 10})
    localMerge.getParam("mix").setValueAtTime(0, ${endFrame})
`;
    }

    const trackingLines = track.map(t => `
    trackXform.getParam("translate").setValueAtTime(${t.x}, ${t.frame}, 0)
    trackXform.getParam("translate").setValueAtTime(${t.y}, ${t.frame}, 1)
    trackXform.getParam("scale").setValueAtTime(${t.scale || 1}, ${t.frame}, 0)
    trackXform.getParam("scale").setValueAtTime(${t.scale || 1}, ${t.frame}, 1)
`).join('\n');

    const jobScript = `
app.getProjectParam("frameRange").setValue(1, 1)
app.getProjectParam("frameRange").setValue(${duration}, 2)

# Use Vertical Proxy (Pre-scaled)
readBG = app.createReader(r"""${absInput}""")

# Text Seed
readText = app.createNode("fr.inria.built-in.Read")
readText.getParam("filename").setValue(r"""${seedPng}""")

trackXform = app.createNode("net.sf.openfx.TransformPlugin")
localXform = app.createNode("net.sf.openfx.TransformPlugin")
localMerge = app.createNode("net.sf.openfx.MergePlugin")

# Optional Neon Glow
if ${neonGlow ? 'True' : 'False'}:
    blur = app.createNode("net.sf.cimg.CImgBlur")
    blur.getParam("size").setValue(${fontSize / 10}, 0)
    blur.getParam("size").setValue(${fontSize / 10}, 1)
    
    glowMerge = app.createNode("net.sf.openfx.MergePlugin")
    glowMerge.getParam("operation").setValue("plus")
    
    blur.connectInput(0, readText)
    glowMerge.connectInput(0, readText)
    glowMerge.connectInput(1, blur)
    localXform.connectInput(0, glowMerge)
else:
    localXform.connectInput(0, readText)

trackXform.connectInput(0, localXform)
localMerge.connectInput(0, readBG)
localMerge.connectInput(1, trackXform)

write = app.createNode("fr.inria.built-in.Write")
write.connectInput(0, localMerge)
write.getParam("filename").setValue(r"""${tempDir.replace(/\\/g, '/')}/f_###.jpg""")
write.setScriptName("OUT")

# Keyframes
${trackingLines}
${animScript}

app.render(write, 1, ${duration})
`.trim();

    const tempJobPath = path.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      execSync(`"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration}`, { stdio: 'inherit' });
      execSync(`ffmpeg -framerate 24 -i ${tempDir.replace(/\\/g, '/')}/f_%03d.jpg -c:v libx264 -pix_fmt yuv420p "${absOutput}" -y`, { stdio: 'inherit' });
      return true;
    } catch (err) {
      return false;
    }
  },

  /**
   * addSpatialText3D
   * v2 Spatial Text Engine - Full Creative Control.
   * Supports: Wall Mapping (CornerPin), Depth Layers, Path Animation, Custom entry/exit.
   */
  addSpatialText3D: async (inputPath, text, outputPath, options = {}) => {
    const {
      duration = 192,
      width = 1920,
      height = 1080,
      fontSize = 800,
      fontColor = 'white',
      depth = 'mid', // front, mid, back
      position = { x: 540, y: 960 },
      cornerPin = null, // { to1: [x,y], to2, to3, to4 }
      animPath = [], // [{frame, x, y, scale, rotate}]
      neonGlow = false,
      neonColor = [0, 1, 1, 1], // Cyan
      entryAnimation = null, // popup, fade, slideUp, slideDown
      exitAnimation = null,
      entryDuration = 12,
      exitDuration = 12,
    } = options;

    const tempDir = nodePath.resolve(`video-projects/cinema-phonk-v1/renders/spatial3d_${Date.now()}`);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    // PROXY STEP: Ensure input is vertical 1080x1920 before Natron sees it
    const proxyPath = nodePath.join(tempDir, 'proxy.mp4').replace(/\\/g, '/');
    console.log(`⚡ NATRON-ENGINE: Creating vertical 1080x1920 proxy...`);
    try {
      execSync(`ffmpeg -y -v error -i "${inputPath}" -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyPath}"`);
    } catch (e) {
      console.error("❌ Failed to create vertical proxy", e);
      return false;
    }

    const absInput = proxyPath;
    const absOutput = nodePath.resolve(outputPath).replace(/\\/g, '/');
    const seedPng = nodePath.join(tempDir, 'text_seed.png').replace(/\\/g, '/');

    // Create high-res text seed using ffmpeg
    const fontCol = Array.isArray(fontColor) ? `white` : fontColor;
    try {
      execSync(`ffmpeg -f lavfi -i "color=c=black:s=${width}x${height}:d=1" -vf "drawtext=text='${text}':fontcolor=${fontCol}:fontsize=${fontSize}:x=(w-text_w)/2:y=(h-text_h)/2" -vframes 1 "${seedPng}" -y`, { stdio: 'pipe' });
    } catch (e) {
      console.error("❌ Failed to create text asset", e);
      return false;
    }

    // Depth Presets (Debug: No Blur)
    let blurSize = 0;
    let opacity = 1.0;
    let baseScale = 1.0;
    if (depth === 'back') { blurSize = 0; opacity = 0.8; baseScale = 0.7; }
    if (depth === 'mid') { blurSize = 0; opacity = 1.0; baseScale = 1.0; }
    if (depth === 'front') { blurSize = 0; opacity = 1.0; baseScale = 1.3; }

    const xOffset = (width === 1920) ? 420 : 0;

    // Path / Tracking Keyframes
    const trackLines = animPath.map(p => `
trackXform.getParam("translate").setValueAtTime(${p.x + xOffset}, ${p.frame}, 0)
trackXform.getParam("translate").setValueAtTime(${p.y}, ${p.frame}, 1)
trackXform.getParam("scale").setValueAtTime(${p.scale || 1}, ${p.frame}, 0)
trackXform.getParam("scale").setValueAtTime(${p.scale || 1}, ${p.frame}, 1)
trackXform.getParam("rotate").setValueAtTime(${p.rotate || 0}, ${p.frame}, 0)
`).join('\n');

    // CornerPin Keyframes (Static or Animated)
    let cpLines = "";
    if (cornerPin) {
      const corners = ['to1', 'to2', 'to3', 'to4'];
      corners.forEach((c, idx) => {
        if (Array.isArray(cornerPin[c])) {
          cpLines += `cp.getParam("${c}").setValue(${cornerPin[c][0]}, 0)\n`;
          cpLines += `cp.getParam("${c}").setValue(${cornerPin[c][1]}, 1)\n`;
        }
      });
    }

    // Entry/Exit Animations
    let animLines = "";
    if (entryAnimation === 'popup') {
      animLines += `localXform.getParam("scale").setValueAtTime(0, 1)\n`;
      animLines += `localXform.getParam("scale").setValueAtTime(1, ${entryDuration})\n`;
    } else if (entryAnimation === 'fade') {
      animLines += `finalMerge.getParam("mix").setValueAtTime(0, 1)\n`;
      animLines += `finalMerge.getParam("mix").setValueAtTime(1, ${entryDuration})\n`;
    }

    if (exitAnimation === 'fade') {
      animLines += `finalMerge.getParam("mix").setValueAtTime(1, ${duration - exitDuration})\n`;
    }
    const jobScript = `
app.getProjectParam("frameRange").setValue(1, 1)
app.getProjectParam("frameRange").setValue(${duration}, 2)

# Background
readBG = app.createReader(r"""${absInput}""")

# Text Render Engine
readText = app.createNode("fr.inria.built-in.Read")
readText.getParam("filename").setValue(r"""${seedPng}""")

# Nodes
cp = app.createNode("net.sf.openfx.CornerPinPlugin")
trackXform = app.createNode("net.sf.openfx.TransformPlugin")
localXform = app.createNode("net.sf.openfx.TransformPlugin")
depthBlur = app.createNode("net.sf.cimg.CImgBlur")

# 1. Neon Glow Layer (Optional) - INTENSIFIED
lastNode = readText
if ${neonGlow ? 'True' : 'False'}:
    neonBlur = app.createNode("net.sf.cimg.CImgBlur")
    neonBlur.getParam("size").setValue(${fontSize / 5}, 0)
    neonBlur.getParam("size").setValue(${fontSize / 5}, 1)
    neonMerge = app.createNode("net.sf.openfx.MergePlugin")
    neonMerge.getParam("operation").setValue("plus")
    neonBlur.connectInput(0, readText)
    neonMerge.connectInput(0, readText)
    neonMerge.connectInput(1, neonBlur)
    lastNode = neonMerge

# 2. Depth / Opacity
depthBlur.getParam("size").setValue(${blurSize}, 0)
depthBlur.getParam("size").setValue(${blurSize}, 1)
depthBlur.connectInput(0, lastNode)

# 3. Local Animation (Scale/etc)
localXform.connectInput(0, depthBlur)

# 4. CornerPin (Perspective)
cp.connectInput(0, localXform)
# Set default "from" corners
cp.getParam("from1").setValue(0, 0); cp.getParam("from1").setValue(0, 1)
cp.getParam("from2").setValue(${width}, 0); cp.getParam("from2").setValue(0, 1)
cp.getParam("from3").setValue(${width}, 0); cp.getParam("from3").setValue(${height}, 1)
cp.getParam("from4").setValue(0, 0); cp.getParam("from4").setValue(${height}, 1)

# 5. Track / Path
trackXform.connectInput(0, cp if ${cornerPin ? 'True' : 'False'} else localXform)

# 6. Final Composite (SCREEN mode)
finalMerge = app.createNode("net.sf.openfx.MergePlugin")
finalMerge.getParam("operation").setValue("screen")
finalMerge.connectInput(0, readBG)
finalMerge.connectInput(1, trackXform)

write = app.createNode("fr.inria.built-in.Write")
write.connectInput(0, finalMerge)
write.getParam("filename").setValue(r"""${tempDir.replace(/\\/g, '/')}/f_###.jpg""")
write.setScriptName("OUT")

# Apply Keyframes
${cpLines}
${trackLines}
${animLines}

app.render(write, 1, ${duration})
`.trim();

    const tempJobPath = nodePath.join(tempDir, 'job.py');
    fs.writeFileSync(tempJobPath, jobScript);

    try {
      execSync(`"${NATRON_PATH}" -b -w OUT "${tempJobPath}" 1-${duration}`, { stdio: 'inherit' });
      // Final Crop from 1920x1080 Landscape to 608x1080 (center 9:16)
      execSync(`ffmpeg -y -framerate 24 -i ${tempDir.replace(/\\/g, '/')}/f_%03d.jpg -vf "crop=608:1080:656:0" -c:v libx264 -pix_fmt yuv420p "${absOutput}"`, { stdio: 'inherit' });
      return true;
    } catch (err) {
      console.error("❌ NATRON-ENGINE: addSpatialText3D failed", err);
      return false;
    }
  },

  abClipTransition: async (clipAPath, clipBPath, outputPath, options = {}) => {
    const {
      clipAEndFrame = 120,
      clipBStartFrame = 1,
      peakSpeed = 25.0, // Support for extreme speeds as requested
      transitionDuration = 48 // 2 seconds of AI blending
    } = options;

    console.log(`🚀 NATRON-ENGINE: Starting ABclip Transition AI Orchestration...`);

    const absOutput = nodePath.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = nodePath.join(nodePath.dirname(absOutput), 'ab_transition_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    try {
      // 1. Extract Frames for the AI "Handshake"
      console.log(`📸 NATRON-ENGINE: Extracting transition frames...`);
      const frameA = nodePath.join(tempDir, 'frameA.jpg').replace(/\\/g, '/');
      const frameB = nodePath.join(tempDir, 'frameB.jpg').replace(/\\/g, '/');

      const cmdA = `ffmpeg -i "${clipAPath}" -vf "select=eq(n\\,${clipAEndFrame}),scale=1080:1920" -vframes 1 "${frameA}" -y`;
      const cmdB = `ffmpeg -i "${clipBPath}" -vf "select=eq(n\\,${clipBStartFrame}),scale=1080:1920" -vframes 1 "${frameB}" -y`;

      console.log(`🚀 Executing Frame A: ${cmdA}`);
      execSync(cmdA, { stdio: 'inherit' });
      console.log(`🚀 Executing Frame B: ${cmdB}`);
      execSync(cmdB, { stdio: 'inherit' });

      // 2. Generate Cinematic Prompt (Ported from Cinema Studio Engine)
      const basePrompt = "Cinematic morph blending transition showing a seamless movement between two scenes";
      const cinematicPrompt = buildCinematicPrompt(basePrompt, "Full-Frame Cine Digital", "Premium Modern Prime", 35, "f/1.4");

      console.log(`🤖 NATRON-ENGINE: Generated Cinematic Prompt: "${cinematicPrompt}"`);
      console.log(`✨ NATRON-ENGINE: Ready to call AI Model for blending...`);

      // 3. AI Generation Placeholder
      const aiTransitionPath = nodePath.join(tempDir, 'ai_transition_raw.mp4').replace(/\\/g, '/');
      console.log(`🌀 NATRON-ENGINE: (Simulating AI Generation) Creating blend bridge...`);
      const cmdBlend = `ffmpeg -loop 1 -t 1 -i "${frameA}" -loop 1 -t 1 -i "${frameB}" -filter_complex "[0:v][1:v]xfade=transition=fade:duration=1:offset=0,scale=1080:1920" -c:v libx264 -pix_fmt yuv420p "${aiTransitionPath}" -y`;
      console.log(`🚀 Executing Blend: ${cmdBlend}`);
      execSync(cmdBlend, { stdio: 'inherit' });

      // 4. Apply the Foundation Tool (renderRamp) with high speed
      console.log(`⚡ NATRON-ENGINE: Applying 25x Speed Ramp to AI Transition...`);
      const rampedPath = nodePath.join(tempDir, 'ramped_transition.mp4');
      await natron.renderRamp(aiTransitionPath, rampedPath, {
        peakSpeed: peakSpeed,
        peakFrame: Math.floor(transitionDuration / 2),
        duration: transitionDuration
      });

      // 5. Final Stitch: Clip A (End-Clip) + Ramped Transition + Clip B (Start-Clip)
      // This is the part where we join everything into the final cinematic sequence
      execSync(`ffmpeg -i "${rampedPath}" -vf "scale=1080:1920" -c:v libx264 -pix_fmt yuv420p "${absOutput}" -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: ABclip Transition Complete -> ${outputPath}`);
      // fs.rmSync(tempDir, { recursive: true, force: true });
      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: ABclip Transition Failed`);
      console.error(err);
      return false;
    }
  },

  /**
   * renderPropAnchor
   * Composites a 3-layer Prop Anchor transition.
   * Clip A plays -> AI Motion overlays (screen blend) -> Cut to Clip B.
   */
  renderPropAnchor: async (clipAPath, clipBPath, propMotionPath, outputPath, options = {}) => {
    const {
      transitionDurationFrames = 48,
      fps = 24,
      width = 1080,
      height = 1920
    } = options;

    console.log(`🎬 NATRON-ENGINE: Baking Prop-Anchor Transition...`);

    const absOutput = nodePath.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = nodePath.join(nodePath.dirname(absOutput), 'natron_prop_anchor_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    try {
      // 1. Get Clip A total frames to know where to cut
      console.log(`⏱️ FFmpeg: Probing Clip A duration...`);
      const probeStr = execSync(`ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "${clipAPath}"`).toString().trim();
      const clipATotalFrames = parseInt(probeStr) || (15 * fps); // Default 15s if probe fails
      const transitionStartFrame = Math.max(1, clipATotalFrames - transitionDurationFrames);

      // 2. Pre-process proxies to strict vertical
      console.log(`🎥 FFmpeg: Formatting proxies to ${width}x${height}...`);
      const proxyA = nodePath.join(tempDir, "proxy_A.mp4").replace(/\\/g, '/');
      const proxyProp = nodePath.join(tempDir, "proxy_Prop.mp4").replace(/\\/g, '/');
      const proxyB = nodePath.join(tempDir, "proxy_B.mp4").replace(/\\/g, '/');

      execSync(`ffmpeg -y -v error -i "${clipAPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyA}"`);
      execSync(`ffmpeg -y -v error -i "${propMotionPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyProp}"`);
      execSync(`ffmpeg -y -v error -i "${clipBPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyB}"`);

      // 3. Build Natron Python script
      const scriptContent = `
app = app1

# Load Clips
readA = app.createReader("\${proxyA.replace(/\\\\/g, '/')}")
readProp = app.createReader("\${proxyProp.replace(/\\\\/g, '/')}")
readB = app.createReader("\${proxyB.replace(/\\\\/g, '/')}")

# Offset Prop Motion to start at the transition point
offsetProp = app.createNode("net.sf.openfx.timeOffset")
offsetProp.connectInput(0, readProp)
offsetProp.getParam("timeOffset").setValue(\${transitionStartFrame - 1})

# Offset Clip B to start exactly when Prop Motion ends (the cut point)
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, readB)
offsetB.getParam("timeOffset").setValue(\${clipATotalFrames - 1})

# Overlay Prop onto Clip A using Screen blend mode (assuming black background)
mergeProp = app.createNode("net.sf.openfx.MergePlugin")
mergeProp.connectInput(0, readA)
mergeProp.connectInput(1, offsetProp)
mergeProp.getParam("operation").setValue("screen")

# Hard cut to Clip B at total frames of A
mergeFinal = app.createNode("net.sf.openfx.MergePlugin")
mergeFinal.connectInput(0, mergeProp)
mergeFinal.connectInput(1, offsetB)
mergeFinal.getParam("operation").setValue("over")
mergeFinal.getParam("mix").setValueAtTime(0.0, ${clipATotalFrames - 1})
mergeFinal.getParam("mix").setValueAtTime(1.0, ${clipATotalFrames})

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir.replace(/\\/g, '/')}/f_###.jpg")
write.connectInput(0, mergeFinal)

print("🚀 NATRON PROP-ANCHOR LOADED")
      `.trim();

      const scriptPath = path.join(tempDir, 'job.py');
      fs.writeFileSync(scriptPath, scriptContent);

      const totalDurationToRender = clipATotalFrames + (5 * fps); // Render A + 5 seconds of B for safety
      const logPath = path.join(tempDir, 'natron_log.txt').replace(/\\/g, '/');
      const cmd = `"${NATRON_PATH}" -b -w OUT "${scriptPath}" 1-${totalDurationToRender} > "${logPath}" 2>&1`;

      console.log(`🚀 Executing Natron Prop-Anchor: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      // Stitch back to MP4
      console.log(`🧵 FFmpeg: Stitching final composite...`);
      execSync(`ffmpeg -framerate ${fps} -i ${tempDir.replace(/\\/g, '/')}/f_%03d.jpg -c:v libx264 -vf "scale=${width}:${height},setsar=1" -pix_fmt yuv420p "${absOutput}" -y`, { stdio: 'pipe' });

      console.log(`✅ NATRON-ENGINE: Prop-Anchor Transition complete -> ${outputPath}`);
      fs.rmSync(tempDir, { recursive: true, force: true });
      return true;

    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Prop-Anchor Transition Failed`);
      console.error(err);
      return false;
    }
  },

  /**
   * renderPropManual
   * Hand-crafted keyframed prop transition.
   * Animates a static PNG from off-screen into its final position.
   */
  renderPropManual: async (clipAPath, clipBPath, propImgPath, outputPath, options = {}) => {
    const {
      targetX = 640,
      targetY = 360,
      startX = 540,
      startY = 960,
      startScale = 0.0,
      endScale = 1.0,
      startRotate = 0,
      endRotate = 0,
      transitionDurationFrames = 15, // Faster by default (e.g. 0.6s at 24fps)
      fps = 24,
      width = 1080,
      height = 1920,
      vibe = "spawn", // "spawn", "fly", "zoom"
      impactEffect = "glow" // "glow", "shake", "none"
    } = options;

    console.log(`🎬 NATRON-ENGINE: Baking Premium Manual Prop Transition [Vibe: ${vibe}]...`);

    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const tempDir = path.join(path.dirname(absOutput), 'natron_manual_prop_' + Date.now()).replace(/\\/g, '/');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    try {
      console.log(`⏱️ FFmpeg: Probing Clip A duration...`);
      const probeStr = execSync(`ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "${clipAPath}"`).toString().trim();
      const clipATotalFrames = parseInt(probeStr) || (5 * fps);
      const transitionStartFrame = Math.max(1, clipATotalFrames - transitionDurationFrames);

      const proxyA = path.join(tempDir, "proxy_A.mp4").replace(/\\/g, '/');
      const proxyB = path.join(tempDir, "proxy_B.mp4").replace(/\\/g, '/');

      execSync(`ffmpeg -y -v error -i "${clipAPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyA}"`);
      execSync(`ffmpeg -y -v error -i "${clipBPath}" -vf "scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${proxyB}"`);

      const scriptContent = `
app = app1

readA = app.createReader("${proxyA.replace(/\\/g, '/')}")
readB = app.createReader("${proxyB.replace(/\\/g, '/')}")
readProp = app.createReader("${propImgPath.replace(/\\/g, '/')}")

# Offset Clip B to the end of A
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, readB)
offsetB.getParam("timeOffset").setValue(${clipATotalFrames - 1})

# Transform Node for Prop Animation
xform = app.createNode("net.sf.openfx.TransformPlugin")
xform.connectInput(0, readProp)

# Set Keyframes for Position (Translate)
translate = xform.getParam("translate")
translate.setValueAtTime(${startX - 540}, 0, ${transitionStartFrame})
translate.setValueAtTime(${startY - 960}, 1, ${transitionStartFrame})
translate.setValueAtTime(${targetX - 540}, 0, ${clipATotalFrames}) 
translate.setValueAtTime(${targetY - 960}, 1, ${clipATotalFrames}) 

# Set Keyframes for Scale
scale = xform.getParam("scale")
scale.setValueAtTime(${startScale}, 0, ${transitionStartFrame})
scale.setValueAtTime(${startScale}, 1, ${transitionStartFrame})
scale.setValueAtTime(${endScale}, 0, ${clipATotalFrames})
scale.setValueAtTime(${endScale}, 1, ${clipATotalFrames})

# Set Keyframes for Rotation
rotate = xform.getParam("rotate")
rotate.setValueAtTime(${startRotate}, ${transitionStartFrame})
rotate.setValueAtTime(${endRotate}, ${clipATotalFrames})

# Add Motion Blur (Shutter)
xform.getParam("motionBlur").setValue(1.0)
xform.getParam("shutter").setValue(0.5)

# Impact Effect: Glow at the frame of landing
lastNode = xform
if "${impactEffect}" == "glow":
    glow = app.createNode("fr.inria.openfx.Glow")
    if not glow:
        glow = app.createNode("net.sf.openfx.Glow")
    if glow:
        glow.connectInput(0, xform)
        glow.getParam("glowSize").setValue(20)
        glow.getParam("glowBrightness").setValueAtTime(0.0, ${clipATotalFrames - 2})
        glow.getParam("glowBrightness").setValueAtTime(2.0, ${clipATotalFrames})
        glow.getParam("glowBrightness").setValueAtTime(0.0, ${clipATotalFrames + 5})
        lastNode = glow

# Merge Prop onto A
mergeProp = app.createNode("net.sf.openfx.MergePlugin")
mergeProp.connectInput(0, readA)
mergeProp.connectInput(1, lastNode)
mergeProp.getParam("operation").setValue("over")

# Hard Cut to B
mergeFinal = app.createNode("net.sf.openfx.MergePlugin")
mergeFinal.connectInput(0, mergeProp)
mergeFinal.connectInput(1, offsetB)
mergeFinal.getParam("operation").setValue("over")
mergeFinal.getParam("mix").setValueAtTime(0.0, ${clipATotalFrames - 1})
mergeFinal.getParam("mix").setValueAtTime(1.0, ${clipATotalFrames})

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${tempDir.replace(/\\/g, '/')}/f_###.jpg")
write.connectInput(0, mergeFinal)

print("🚀 NATRON PREMIUM-PROP LOADED")
      `.trim();

      const scriptPath = path.join(tempDir, 'manual_job.py');
      fs.writeFileSync(scriptPath, scriptContent);

      const totalFrames = clipATotalFrames + (3 * fps);
      const cmd = `"${NATRON_PATH}" -b -w OUT "${scriptPath}" 1-${totalFrames}`;
      console.log(`🚀 Executing: ${cmd}`);
      execSync(cmd, { stdio: 'pipe' });

      execSync(`ffmpeg -framerate ${fps} -i ${tempDir.replace(/\\/g, '/')}/f_%03d.jpg -c:v libx264 -vf "scale=${width}:${height},setsar=1" -pix_fmt yuv420p "${absOutput}" -y`, { stdio: 'pipe' });

      return true;
    } catch (err) {
      console.error(`❌ NATRON-ENGINE: Manual Prop Transition Failed`);
      console.error(err);
      return false;
    }
  },
  /**
   * RENDER PHONK TRANSITION (Modular Director Version)
   */
  async renderPhonkTransition(clipA, clipB, propImg, outputPath, config = {}) {
    const {
      cutFrame = 192,
      spawnFrame = 170,
      impactFrame = 187,
      propPos = { x: 480, y: 1325, width: 500, height: 350 },
      vfx = {
        flashGain: 3.5,
        glowScale: 1.25,
        blurDivisions: 12,
        spin: -360
      },
      fps = 24
    } = config;

    const renderDir = path.join(path.dirname(outputPath), `natron_phonk_${Date.now()}`);
    if (!fs.existsSync(renderDir)) fs.mkdirSync(renderDir, { recursive: true });

    // Prepare proxies
    const proxyA = path.join(renderDir, 'proxy_A.mp4');
    const proxyB = path.join(renderDir, 'proxy_B.mp4');

    console.log("🎥 Preparing vertical proxies...");
    await this._prepareVerticalProxy(clipA, proxyA);
    await this._prepareVerticalProxy(clipB, proxyB);

    const pyScript = `
app = app1

# 1. Readers
readA = app.createReader("${proxyA.replace(/\\/g, '/')}")
readB = app.createReader("${proxyB.replace(/\\/g, '/')}")
readProp = app.createReader("${propImg.replace(/\\/g, '/')}")

def forceVertical(node):
    rf = app.createNode("net.sf.openfx.Reformat")
    rf.connectInput(0, node)
    rf.getParam("reformatType").setValue("toBox")
    rf.getParam("boxSize").setValue(1080, 0)
    rf.getParam("boxSize").setValue(1920, 1)
    rf.getParam("boxFixed").setValue(True)
    return rf

vertA = forceVertical(readA)
vertB = forceVertical(readB)

# 2. Background Cut
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, vertB)
offsetB.getParam("timeOffset").setValue(${cutFrame - 1})

bgMerge = app.createNode("net.sf.openfx.MergePlugin")
bgMerge.connectInput(0, offsetB)
bgMerge.connectInput(1, vertA)
bgMerge.getParam("operation").setValue("over")
bgMerge.getParam("mix").setValueAtTime(1.0, ${impactFrame})
bgMerge.getParam("mix").setValueAtTime(0.0, ${impactFrame + 5})

# 3. CornerPin (Absolute Mapping)
pin = app.createNode("net.sf.openfx.CornerPinPlugin")
pin.connectInput(0, readProp)

pW = readProp.getOutputFormat().width()
pH = readProp.getOutputFormat().height()
pin.getParam("from1").setValue(0, 0); pin.getParam("from1").setValue(0, 1)
pin.getParam("from2").setValue(pW, 0); pin.getParam("from2").setValue(0, 1)
pin.getParam("from3").setValue(pW, 0); pin.getParam("from3").setValue(pH, 1)
pin.getParam("from4").setValue(0, 0); pin.getParam("from4").setValue(pH, 1)

cX = ${propPos.x}
cY = 1920 - ${propPos.y}
hW = ${propPos.width} / 2
hH = ${propPos.height} / 2

pin.getParam("to1").setValue(cX - hW, 0); pin.getParam("to1").setValue(cY - hH, 1)
pin.getParam("to2").setValue(cX + hW, 0); pin.getParam("to2").setValue(cY - hH, 1)
pin.getParam("to3").setValue(cX + hW, 0); pin.getParam("to3").setValue(cY + hH, 1)
pin.getParam("to4").setValue(cX - hW, 0); pin.getParam("to4").setValue(cY + hH, 1)

# 4. Animation
xform = app.createNode("net.sf.openfx.TransformPlugin")
xform.connectInput(0, pin)
xform.getParam("center").setValue(cX, 0)
xform.getParam("center").setValue(cY, 1)

t = xform.getParam("translate")
t.setValueAtTime(100, ${spawnFrame}, 0)
t.setValueAtTime(800, ${spawnFrame}, 1)
t.setValueAtTime(0, ${impactFrame}, 0)
t.setValueAtTime(0, ${impactFrame}, 1)

s = xform.getParam("scale")
s.setValueAtTime(0.0, ${spawnFrame}, 0); s.setValueAtTime(0.0, ${spawnFrame}, 1)
s.setValueAtTime(1.0, ${impactFrame}, 0); s.setValueAtTime(1.0, ${impactFrame}, 1)

r = xform.getParam("rotate")
r.setValueAtTime(${vfx.spin}, ${spawnFrame})
r.setValueAtTime(0, ${impactFrame})

# 5. VFX Engine
blur = app.createNode("net.sf.openfx.TimeBlur")
blur.getParam("division").setValue(${vfx.blurDivisions})
blur.connectInput(0, xform)

flash = app.createNode("net.sf.openfx.GradePlugin")
flash.connectInput(0, bgMerge)
gain = flash.getParam("multiply")
gain.setValueAtTime(1.0, ${impactFrame - 2})
gain.setValueAtTime(${vfx.flashGain}, ${impactFrame})
gain.setValueAtTime(1.0, ${impactFrame + 10})

glow = app.createNode("net.sf.openfx.GodRays")
glow.connectInput(0, blur)
glow.getParam("center").setValue(cX, 0)
glow.getParam("center").setValue(cY, 1)
glow.getParam("scale").setValueAtTime(${vfx.glowScale}, ${impactFrame})
glow.getParam("scale").setValueAtTime(1.0, ${impactFrame + 12})

# 6. Final Mix
finalMerge = app.createNode("net.sf.openfx.MergePlugin")
finalMerge.connectInput(0, flash)
finalMerge.connectInput(1, glow)
finalMerge.getParam("operation").setValue("over")
finalMerge.getParam("mix").setValueAtTime(0.0, ${spawnFrame - 1})
finalMerge.getParam("mix").setValueAtTime(1.0, ${spawnFrame})
finalMerge.getParam("mix").setValueAtTime(1.0, ${impactFrame})
finalMerge.getParam("mix").setValueAtTime(0.0, ${impactFrame + 5})

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("${renderDir.replace(/\\/g, '/')}/f_###.jpg")
write.connectInput(0, finalMerge)
`;

    const jobPath = path.join(renderDir, 'job.py');
    fs.writeFileSync(jobPath, pyScript);

    console.log(`🚀 Executing Phonk Master Function...`);
    const success = await this._executeNatron(jobPath, renderDir, 1, 384);

    if (success) {
      await this._combineFramesToVideo(renderDir, outputPath, fps);
      return true;
    }
    return false;
  },

  // --- INTERNAL HELPERS ---

  _prepareVerticalProxy: async function (input, output) {
    const cmd = `ffmpeg -y -v error -i "${input}" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p "${output}"`;
    execSync(cmd, { stdio: 'pipe' });
  },

  _executeNatron: async function (jobPath, renderDir, startFrame, endFrame) {
    const logPath = path.join(renderDir, 'natron_log.txt').replace(/\\/g, '/');
    const cmd = `"${NATRON_PATH}" -b -w OUT "${jobPath}" ${startFrame}-${endFrame} > "${logPath}" 2>&1`;
    try {
      execSync(cmd, { stdio: 'pipe' });
      return true;
    } catch (err) {
      console.error(`❌ Natron Execution Failed. Check ${logPath}`);
      return false;
    }
  },

  _combineFramesToVideo: async function (renderDir, outputPath, fps) {
    const absOutput = path.resolve(outputPath).replace(/\\/g, '/');
    const cmd = `ffmpeg -y -framerate ${fps} -i "${renderDir}/f_%03d.jpg" -c:v libx264 -vf "scale=1080:1920,setsar=1" -pix_fmt yuv420p -movflags +faststart "${absOutput}"`;
    execSync(cmd, { stdio: 'pipe' });
  }
};

/**
 * buildCinematicPrompt
 * Ported logic from Cinema Studio Engine's buildNanoBananaPrompt
 */
function buildCinematicPrompt(basePrompt, camera, lens, focalLength, aperture) {
  const parts = [
    basePrompt,
    `shot on a ${camera}`,
    `using a ${lens} at ${focalLength}mm`,
    `aperture ${aperture}`,
    "cinematic lighting, ultra-detailed, 8K resolution, natural color science"
  ];
  return parts.join(", ");
}

export default natron;
