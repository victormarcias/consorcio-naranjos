# invoice

Carga un gasto del consorcio desde la foto o el PDF de un ticket. Lee la
fecha y el monto, reduce la foto, la guarda en la carpeta de comprobantes del
mes y agrega el gasto en la planilla de expensas. Se usa con `/invoice`, el
archivo y, si el ticket no lo dice, qué se compró.

Toca el Google Drive del consorcio, solo con el conector `drive-consorcio`: un
archivo nuevo y una fila de la planilla. No borra nada. Al terminar muestra el
resumen y los links para revisar.
