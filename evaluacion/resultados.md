# Evaluacion de los detectores

Generado: 2026-12-05T06:19:48.142Z con `node scripts/evaluar.js`

## Datos

| Corrida | Uso | Condicion | Lecturas con bomba ON |
|---|---|---|---|
| normal-3 | calibracion | normal | 51 |
| normal-4 | evaluacion | normal | 16 |
| obstruccion-3 | evaluacion | obstruccion | 52 |

Etiquetas: anomalia del segundo 25 al 40 en obstruccion-3. Se excluyen 2 s antes y 5 s despues como transicion (el cronometro manual tiene +-2 s y la bomba tarda en recuperarse).

## Linea base (corridas de calibracion)

| Variable | Media | Desviacion |
|---|---|---|
| corriente | 0.1675 | 0.0082 |
| voltaje | 4.5904 | 0.0207 |
| temperatura | 17.9400 | 0.0000 |

## Parametros

- umbral (umbral-v2): {"version":"umbral-v2","corriente":{"min":0.08,"max":0.6},"temperatura":{"max":45},"voltaje":{"min":4.4}}
- umbral_calibrado: media +- 3 desviaciones de la calibracion (corriente y voltaje)
- zscore (zscore-v2): {"version":"zscore-v2","ventana":30,"minimo":10,"limite":3,"desviacionMin":{"corriente":0.01,"temperatura":0.3,"voltaje":0.02}}
- ewma (ewma-v1): {"version":"ewma-v1","lambda":0.3,"L":3,"descartar":3,"referencia":12,"desviacionMin":{"corriente":0.005,"temperatura":0.2,"voltaje":0.01}}

## Matriz de confusion y metricas (por lectura)

| Metodo | VP | FP | VN | FN | Precision | Recall | F1 | Tasa de falsas alarmas |
|---|---|---|---|---|---|---|---|---|
| umbral | 0 | 0 | 51 | 12 | n/a | 0.0 % | n/a | 0.0 % |
| umbral_calibrado | 0 | 1 | 50 | 12 | 0.0 % | 0.0 % | n/a | 2.0 % |
| zscore | 0 | 0 | 51 | 12 | n/a | 0.0 % | n/a | 0.0 % |
| ewma | 12 | 2 | 49 | 0 | 85.7 % | 100.0 % | 92.3 % | 3.9 % |

## Por corrida

| Metodo | normal-4: lecturas con alerta | obstruccion-3: lecturas con alerta | Latencia de deteccion |
|---|---|---|---|
| umbral | 0 | 0 | no detecto |
| umbral_calibrado | 1 | 0 | no detecto |
| zscore | 0 | 0 | no detecto |
| ewma | 0 | 17 | -1 s |
