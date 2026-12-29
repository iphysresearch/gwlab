     // Viewed from the incoming beam (-z), instrument +x points to the left.
     // Separate photosensitive sectors are schematic. The DWS widget uses
     // their local front-view coordinates, independent of the global camera.
     if(x===tx){
       const sector=shape('iscQuadrant',()=>new A.RingGeometry(.011,.173,18,1,.055,P/2-.11))
       for(const [key,angle] of [['A',P/2],['B',P],['C',-P/2],['D',0]]){
         const q=node(diode,sector,satin.clone(),0,0,-.227)
         q.name='Taiji-QPD-'+key
         qpd25[key]=q
         q.rotation.z=angle
         q.material.color.setHex(0x165c7d)
       }
       const ring=qpd25.ring=node(diode,shape('iscRing',()=>new A.TorusGeometry(.286,.012,8,48)),glow(0x75e9ff,.9),0,0,-.01)
       ring.name='Taiji-DWS-focus'
       ring.visible=false
     }
