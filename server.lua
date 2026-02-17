local RES_NAME = GetCurrentResourceName()

--==============================================================
--  Gestion calibration JSON
--==============================================================

local function loadCalibrationFromFile()
    if Config.CalibrationStorage ~= 'json' then return nil end

    local file = Config.CalibrationFile or 'calibration.json'
    local str  = LoadResourceFile(RES_NAME, file)
    if not str or str == '' then return nil end

    local ok, data = pcall(json.decode, str)
    if not ok or type(data) ~= 'table' then
        print('[polymap] Erreur decode calibration.json : ' .. tostring(data))
        return nil
    end

    return data
end

local function saveCalibrationToFile(data)
    if Config.CalibrationStorage ~= 'json' then return end

    local file    = Config.CalibrationFile or 'calibration.json'
    local content = json.encode(data or {})
    SaveResourceFile(RES_NAME, file, content, -1)
end

--==============================================================
--  CALIBRATION AFFINE (a,b,c,d,tx,ty)
--==============================================================

-- Client → serveur : sauvegarde de la calibration
RegisterNetEvent('polymap:server:setAffine', function(data)
    local src = source
    if type(data) ~= 'table' then return end

    local a  = tonumber(data.a)
    local b  = tonumber(data.b)
    local c  = tonumber(data.c)
    local d  = tonumber(data.d)
    local tx = tonumber(data.tx)
    local ty = tonumber(data.ty)

    if not (a and b and c and d and tx and ty) then
        print('[polymap] setAffine: données invalides de ' .. tostring(src))
        return
    end

    saveCalibrationToFile({
        a = a, b = b, c = c, d = d, tx = tx, ty = ty
    })

    print(('[polymap] Calibration affine mise à jour par %s (a=%.6f, b=%.6f, c=%.6f, d=%.6f, tx=%.2f, ty=%.2f)')
        :format(tostring(src), a, b, c, d, tx, ty))

    -- push vers tous les clients
    TriggerClientEvent('polymap:client:setAffine', -1, {
        a = a, b = b, c = c, d = d, tx = tx, ty = ty
    })
end)

-- Client → serveur : demande de la calibration actuelle
RegisterNetEvent('polymap:server:requestAffine', function()
    local src  = source
    local data = loadCalibrationFromFile()
    if not data then return end

    TriggerClientEvent('polymap:client:setAffine', src, data)
end)
