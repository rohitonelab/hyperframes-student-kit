app = app1

readA = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077810519/proxy_A.mp4")
readB = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077810519/proxy_B.mp4")
readProp = app.createReader("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/prop_anchor_1778077796703/prop_static.png")

# Offset Clip B to the end of A
offsetB = app.createNode("net.sf.openfx.timeOffset")
offsetB.connectInput(0, readB)
offsetB.getParam("timeOffset").setValue(191)

# Transform Node for Prop Animation
xform = app.createNode("net.sf.openfx.TransformPlugin")
xform.connectInput(0, readProp)

# Set Keyframes for Position (Translate)
translate = xform.getParam("translate")
translate.setValueAtTime(0, 0, 178)
translate.setValueAtTime(40, 1, 178)
translate.setValueAtTime(0, 0, 192) 
translate.setValueAtTime(40, 1, 192) 

# Set Keyframes for Scale
scale = xform.getParam("scale")
scale.setValueAtTime(0, 0, 178)
scale.setValueAtTime(0, 1, 178)
scale.setValueAtTime(1, 0, 192)
scale.setValueAtTime(1, 1, 192)

# Set Keyframes for Rotation
rotate = xform.getParam("rotate")
rotate.setValueAtTime(0, 178)
rotate.setValueAtTime(0, 192)

# Add Motion Blur (Shutter)
xform.getParam("motionBlur").setValue(1.0)
xform.getParam("shutter").setValue(0.5)

# Impact Effect: Glow at the frame of landing
lastNode = xform
if "glow" == "glow":
    glow = app.createNode("net.sf.openfx.Glow")
    glow.connectInput(0, xform)
    glow.getParam("glowSize").setValue(20)
    glow.getParam("glowBrightness").setAnimated(True)
    glow.getParam("glowBrightness").setValueAtTime(0.0, 190)
    glow.getParam("glowBrightness").setValueAtTime(2.0, 192)
    glow.getParam("glowBrightness").setValueAtTime(0.0, 197)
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
mergeFinal.getParam("mix").setValueAtTime(0.0, 191)
mergeFinal.getParam("mix").setValueAtTime(1.0, 192)

write = app.createNode("fr.inria.built-in.Write")
write.setScriptName("OUT")
write.getParam("filename").setValue("D:/DESISWAG/hyperframes-student-kit/video-projects/cinema-phonk-v1/natron_manual_prop_1778077810519/f_###.jpg")
write.connectInput(0, mergeFinal)

print("🚀 NATRON PREMIUM-PROP LOADED")