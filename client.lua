---@class MapZonePoint
---@field x number
---@field y number
---@field z number

---@class DynamicPolygon
---@field id string
---@field name string      -- "#RRGGBBAA" ou "RRGGBBAA"
---@field color string
---@field icon string
---@field visible boolean
---@field points MapZonePoint[]

---@type table<string, DynamicPolygon>
local currentPolygons = {}

local function hexToRgba(hex)
    if type(hex) ~= 'string' then
        return { r = 255, g = 0, b = 0, a = 120 }
    end

    hex = hex:gsub('#', '')
    if #hex == 6 then
        hex = hex .. 'FF'
    elseif #hex == 3 then
        hex = hex:sub(1, 1) .. hex:sub(1, 1) ..
            hex:sub(2, 2) .. hex:sub(2, 2) ..
            hex:sub(3, 3) .. hex:sub(3, 3) .. 'FF'
    elseif #hex ~= 8 then
        return { r = 255, g = 0, b = 0, a = 120 }
    end

    local r = tonumber(hex:sub(1, 2), 16) or 255
    local g = tonumber(hex:sub(3, 4), 16) or 0
    local b = tonumber(hex:sub(5, 6), 16) or 0
    local a = tonumber(hex:sub(7, 8), 16) or 120

    return { r = r, g = g, b = b, a = a }
end

local function upsertLocal(poly)
    if type(poly) ~= 'table' or type(poly.id) ~= 'string' or poly.id == '' then
        return
    end

    currentPolygons[poly.id] = {
        id      = poly.id,
        name    = poly.name or poly.id,
        color   = poly.color or '#FF0000FF',
        icon    = poly.icon or '',
        visible = poly.visible ~= false,
        points  = poly.points or {}
    }
end

local function buildNuiPolygons()
    local list = {}

    for id, poly in pairs(currentPolygons) do
        if poly.visible and poly.points and #poly.points >= 3 then
            list[#list + 1] = {
                -- name   = poly.name or id, Pour afficher un text sur la zone
                color  = hexToRgba(poly.color),
                points = poly.points -- x,y,z (z sera ignoré par la NUI)
            }
        end
    end

    return list
end

local function sendPolygonsToNui()
    SendNUIMessage({
        action   = 'setPolygons',
        polygons = buildNuiPolygons()
    })
end

local function notify(msg, t)
    if lib and lib.notify then
        lib.notify({
            title       = 'PolyMap',
            description = msg,
            type        = t or 'inform'
        })
    else
        print(('[PolyMap] %s'):format(msg))
    end
end

--======================================================================--
--  OUVERTURE / FERMETURE NUI
--======================================================================--

local mapOpen = false

local function openMap()
    if mapOpen then return end
    mapOpen = true

    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'show' })
    SendNUIMessage({ action = 'setDisplayMode', mode = mode or 'window' })
    -- on push les polygones qu'on a (export AddPolygonOnMap les remplit)
    sendPolygonsToNui()

    -- on demande aussi la calibration affine (a,b,c,d,tx,ty) au serveur (JSON)
    TriggerServerEvent('polymap:server:requestAffine')
end

local function closeMap()
    if not mapOpen then return end
    mapOpen = false

    SetNuiFocus(false, false)
    SendNUIMessage({ action = 'hide' })
end

RegisterCommand('mapui', function()
    if mapOpen then closeMap() else openMap('window') end
end, false)

RegisterKeyMapping('mapui', 'Ouvrir la carte custom', 'keyboard', 'F10') -- Pour ouvir la carte

RegisterNUICallback('close', function(_, cb)
    closeMap()
    cb('ok')
end)

--======================================================================--
--  CALIBRATION AFFINE
--======================================================================--

-- Helper : lance un calibrage depuis la position du joueur
local function startCalibrationFromPlayer()
    if not mapOpen then
        openMap()
    end

    local ped = PlayerPedId()
    local c = GetEntityCoords(ped)

    -- on dit à la NUI : "voici ma position monde, attends un clic"
    SendNUIMessage({
        action = 'startCalibration',
        worldX = c.x,
        worldY = c.y
    })

    notify('Mode calibration : clique sur la map à l’endroit où tu te vois.', 'inform')
end

-- /polymap_calib : tu peux lancer cette commande 3 fois a faire un seul fois
RegisterCommand('polymap_calib', function()
    startCalibrationFromPlayer()
end, false)

RegisterKeyMapping('polymap_calib', 'Calibration PolyMap', 'keyboard', 'F11') -- pour calibrer bien desactiver apres utilisation

-- callback appelé par app.js (fetch https://<res>/calibrationResult)
RegisterNUICallback('calibrationResult', function(data, cb)
    local a  = tonumber(data.a)
    local b  = tonumber(data.b)
    local c  = tonumber(data.c)
    local d  = tonumber(data.d)
    local tx = tonumber(data.tx)
    local ty = tonumber(data.ty)

    if not (a and b and c and d and tx and ty) then
        notify('Calibration reçue invalide.', 'error')
        cb('error')
        return
    end

    -- applique immédiatement l’affine côté NUI
    SendNUIMessage({
        action = 'setAffine',
        a      = a,
        b      = b,
        c      = c,
        d      = d,
        tx     = tx,
        ty     = ty
    })

    -- envoie au serveur pour sauvegarde JSON
    TriggerServerEvent('polymap:server:setAffine', {
        a  = a,
        b  = b,
        c  = c,
        d  = d,
        tx = tx,
        ty = ty
    })

    notify('Calibration affine appliquée et sauvegardée.', 'success')
    cb('ok')
end)

-- event pour appliquer une calibration envoyée par le serveur
RegisterNetEvent('polymap:client:setAffine', function(data)
    if type(data) ~= 'table' then return end

    local a  = tonumber(data.a)
    local b  = tonumber(data.b)
    local c  = tonumber(data.c)
    local d  = tonumber(data.d)
    local tx = tonumber(data.tx)
    local ty = tonumber(data.ty)

    if not (a and b and c and d and tx and ty) then
        return
    end

    SendNUIMessage({
        action = 'setAffine',
        a      = a,
        b      = b,
        c      = c,
        d      = d,
        tx     = tx,
        ty     = ty
    })
end)

--======================================================================--
--  EXPORTS (TOUT EN LOCAL)
--======================================================================--

exports('AddPolygonOnMap', function(data)
    if type(data) ~= 'table' then return false end
    if type(data.id) ~= 'string' or data.id == '' then return false end
    if type(data.points) ~= 'table' or #data.points < 3 then return false end

    upsertLocal(data)

    if mapOpen then
        sendPolygonsToNui()
    end
    return true
end)

exports('RemovePolygonFromMap', function(id)
    if type(id) ~= 'string' or id == '' then return false end

    if currentPolygons[id] then
        currentPolygons[id] = nil
        if mapOpen then
            sendPolygonsToNui()
        end
        return true
    end
    return false
end)

exports('SetPolygonVisibility', function(id, state)
    if type(id) ~= 'string' or id == '' then return false end
    if currentPolygons[id] then
        currentPolygons[id].visible = (state == true)
        if mapOpen then
            sendPolygonsToNui()
        end
        return true
    end
    return false
end)
