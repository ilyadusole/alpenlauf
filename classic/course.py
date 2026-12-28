# Run from the repository root with Python, NumPy and SciPy.
import sys, json, base64
import numpy as np
from scipy.ndimage import map_coordinates
m=json.load(open(sys.argv[1], encoding='utf-8'))
grid=np.frombuffer(base64.b64decode(m['terrain']['cm']),'<i2').reshape(401,401)/40
def alt(x,z):return map_coordinates(grid,[(z+1600)/8,(x+1600)/8],order=1,mode='nearest')
p=next(p for p in m["ski"]["pistes"] if p["name"]=="Gasselhöhe-Piste, Weltcupstrecke" and len(p["path"])>36)
assert m["id"]=="reiteralm" and m["terrain"]["perMetre"]==40
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.spatial import cKDTree
x,z,w=np.array(p['path']).T
x=smooth(x,2.5);z=smooth(z,2.5);w=smooth(w,2)
y=alt(x,z)
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
import os
os.makedirs('classic/map',exist_ok=True)
# 1.3x vertical relief for this arcade course
factor=1.3
y=y*factor
d=np.r_[0,np.cumsum(np.linalg.norm(np.diff([x,y,z]),axis=0))]
samples=np.arange(-240,1571,1)
X,Z,W=[CubicSpline(d,val)(d[36]+samples) for val in (x,z,w)]
Y=alt(X,Z)*factor
A=np.arctan2(np.gradient(X),-np.gradient(Z))
W=np.clip(W,15,24)
t=cKDTree(np.array([X,Z]).T)
zs,xs=np.mgrid[224:1601:4,-416:737:4]
dist,j=t.query(np.stack([xs,zs],axis=2))
relief=gaussian_filter(alt(xs,zs),1.05)*factor
# blend across the run to smooth the lateral camber
slope=smooth(Y,6)
blend=np.clip((dist-W[j]+6)/15,0,1)
blend=blend*blend*(3-2*blend)
elev=relief*(.32+.68*blend)+slope[j]*(1-blend)*.68
def field(a,b):return map_coordinates(elev,[(b-224)/4,(a+416)/4],order=1,mode='nearest')
Y=field(X,Z)
pts=np.array([X,Z,W,A,Y]).T
print('course', pts[240],pts[1440],Y[240]-Y[1440],np.degrees(np.arcsin(-np.gradient(smooth(Y,4))))[240:1441:40].round(1))
print('curvature',np.gradient(A)[240:1441].min(),np.gradient(A)[240:1441].max())
def save(name,a):a.astype('<i2').tofile('classic/map/'+name+'.bin')
save('heights',np.round(elev*40));save('edge',np.round((dist-W[j])*10))
trees=np.array(m['trees']).reshape(-1,4)
td,ti=t.query(trees[:,:2])
trees=trees[(td>W[ti]+3)&(td<145)&(ti>140)&(ti<1550)]
print(len(trees))
far=np.frombuffer(base64.b64decode(m['far']['dm']),'<i2').reshape(481,481)
save('peaks',far[::3,::3])
save('near',np.round(grid[::4,::4]*40))
buildings=[b for b in m['buildings'] if t.query(b['pts'][0])[0]<430]
res=dict(credits=m['credits'],route=pts[180:1501].round(4).tolist(),trees=trees.tolist(),buildings=buildings,lifts=[l for l in m['ski']['lifts'] if l['name'] in ['Gasselhöhe II','Sepp\'n Jet Reiteralm II','Muldenlift II']])
json.dump(res,open('classic/map/piste.json','w',encoding='utf-8'),separators=(',',':'))
