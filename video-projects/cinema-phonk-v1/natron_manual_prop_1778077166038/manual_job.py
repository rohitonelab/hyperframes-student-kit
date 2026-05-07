app = app1

readA = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077166038/proxy_A.mp4")
readB = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077166038/proxy_B.mp4")
readProp = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/prop_anchor_1778077145114/prop_static.png")

# Offset Clip B to the end of A
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, readB)
offsetB.getParam("timeOffset").setValue(191)

# Transform Node for Prop Animation
xform = app.createNode("net.sf.openfx.TransformPlugin")
xform.connectInput(0, readProp)

# Set Keyframes for Position (Translate)
translate = xform.getParam("translate")
translate.setAnimated(True)
translate.setValueAtTime(-540, 40, 144)
translate.setValueAtTime(0, 40, 192) # Centered in 1080x1920 space

# Set Keyframes for Scale
scale = xform.getParam("scale")
scale.setAnimated(True)
scale.setValueAtTime(2, 2, 144)
scale.setValueAtTime(1, 1, 192)

# Add Motion Blur
mblur = app.createNode("net.sf.openfx.NoMoBlur")
if not mblur:
    mblur = app.createNode("net.sf.openfx.TimeBlur") # Fallback
if mblur:
    mblur.connectInput(0, xform)
    # Configure shutter if available
else:
    mblur = xform

# Merge Prop onto A
mergeProp = app.createNode("net.sf.openfx.MergePlugin")
mergeProp.connectInput(0, readA)
mergeProp.connectInput(1, mblur)
mergeProp.getParam("operation").setValue("over")

# Hard Cut to B
mergeFinal = app.createNode("net.sf.openfx.MergePlugin")
mergeFinal.connectInput(0, mergeProp)
mergeFinal.connectInput(1, offsetB)
mergeFinal.getParam("operation").setValue("over")
mergeFinal.getParam("mix").setValueAtTime(0.0, 191)
mergeFinal.getParam("mix").setValueAtTime(1.0, 192)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077166038/f_###.jpg")
write.connectInput(0, mergeFinal)

print("🚀 NATRON MANUAL-PROP LOADED")