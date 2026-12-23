"""py stills.py file.mp4 out.jpg t1 t2 ...  contact sheet of frames"""
import sys,cv2,numpy as np
v=cv2.VideoCapture(sys.argv[1]); o=[]
for t in sys.argv[3:]:
    v.set(cv2.CAP_PROP_POS_MSEC,float(t)*1000); ok,f=v.read(); assert ok,t; o.append(cv2.resize(f,(960,540),interpolation=cv2.INTER_AREA))
if len(o)%2: o.append(np.zeros_like(o[0]))
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(o[i:i+2]) for i in range(0,len(o),2)]))
