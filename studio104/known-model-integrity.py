# Explicitly reject conflicting shared catalog payloads; never replace an
# existing model used by other open tabs. Existing matching models are reused.
change('        requireProject(WS.guns[i].pieces.length === g.pieces.length && WS.guns[i].d === g.d);',
'''        const mismatch104=modelPayloadConflict104(g,WS.guns[i],data.version);
        if(mismatch104)throw Error([
          'Project model differs from the loaded catalog. Import cancelled to prevent data loss.',
          'Модель проекта отличается от модели каталога. Импорт отменён во избежание потери данных.',
          'Le modèle du projet diffère du catalogue. Importation annulée pour éviter une perte de données.',
          'Projektmodell unterscheidet sich vom Katalog. Import abgebrochen, um Datenverlust zu vermeiden.',
          '프로젝트 모델이 카탈로그와 다릅니다. 데이터 손실을 방지하기 위해 가져오기를 취소했습니다.'
        ][lang60]+' '+g.name+' ('+mismatch104+')');''')

# Record raw default zones before the existing lazy classifier mutates the
# catalog's piece objects. This is a weak reference, not an extra model cache.
change('const geoCache = [];','const geoCache = [],originalPieceZones104=new WeakMap();')
change('  G.pieces.forEach((p,i)=>p.z=G.rank.a[i].zone);',
       '  if(!originalPieceZones104.has(G.g))originalPieceZones104.set(G.g,G.pieces.map(p=>p.z));\n  G.pieces.forEach((p,i)=>p.z=G.rank.a[i].zone);')
