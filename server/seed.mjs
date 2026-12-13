import { dataFile, resetData } from './storage.mjs'

await resetData()
console.log(`Учебные данные восстановлены в ${dataFile}`)
