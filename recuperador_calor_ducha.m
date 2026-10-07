%% =========================================================================
% RECUPERADOR DE CALOR DE AGUA DE DUCHA (DWHR - DRAIN WATER HEAT RECOVERY)
% =========================================================================
% Autor: Iglesias Alonso, Mario
% Lenguaje: MATLAB (R2020a o superior, sin toolboxes de pago requeridas)
% Unidades: Sistema Internacional (SI) en todo el código
% =========================================================================
% DESCRIPCIÓN DEL SISTEMA:
% Simulación termo-hidráulica acoplada y estacionaria de un recuperador de
% calor para aguas grises de ducha (DWHR horizontal/inclinado).
%
% 1. El agua caliente de ducha (Tce, caudal m_ducha) desciende por gravedad
%    en régimen de lámina libre a lo largo de un desagüe cilíndrico de PVC
%    (diámetro interior D_des, pendiente longitudinal S).
% 2. En el seno del desagüe se dispone un haz de N tubos interiores de cobre
%    (diámetro exterior d_e, interior d_i), por cuyo interior circula agua
%    fría de red (Tfe, caudal mf repartido uniformemente: mf/N por tubo).
% 3. El agua fría precalentada sale a temperatura Tfs y se dirige a una
%    válvula mezcladora termostática, donde se combina con agua caliente de
%    caldera (Tcal, caudal mc) para suministrar el caudal total de ducha
%    (m_ducha) a la temperatura de consigna deseada (Tducha).
%
% ESTRUCTURA ALGORÍTMICA:
% - Bucle exterior: Itera sobre el caudal de agua fría (mf) resolviendo el
%   balance de masa y energía en la válvula mezcladora.
% - Bucle interior: Resuelve simultáneamente las temperaturas de salida de
%   ambos fluidos (Tfs, Tcs), las temperaturas medias de pared de los tubos
%   (Tsi, Tse), las propiedades termofísicas del agua, la hidrodinámica de
%   Manning con los tubos sumergidos, los coeficientes convectivos (hi, he)
%   y la transferencia térmica global mediante el método eps-NTU.
% - Formulación GTCA (Paso 7): Cálculo del diámetro del conducto ficticio D
%   y diámetro equivalente De = D - de a partir de la superficie libre de
%   paso (Slp = A_libre).
% =========================================================================

clear; clc; close all;

%% =========================================================================
% TABLA DE NOMENCLATURA Y UNIDADES (SISTEMA INTERNACIONAL)
% =========================================================================
% PARÁMETROS DE ENTRADA:
%  Tcal              - Temperatura del agua suministrada por caldera [°C]
%  Tducha            - Temperatura de consigna de uso en la ducha [°C]
%  Tfe               - Temperatura de entrada del agua fría de red [°C]
%  V_ducha_Lmin      - Caudal volumétrico total en la ducha [L/min]
%  deltaT_desague    - Enfriamiento del agua durante la caída al desagüe [°C]
%  Tce               - Temperatura del agua caliente a la entrada del desagüe [°C]
%  S                 - Pendiente longitudinal del desagüe [m/m] (-)
%  D_des             - Diámetro interior del desagüe de PVC [m]
%  N                 - Número de tubos interiores de cobre (-)
%  d_e               - Diámetro exterior de los tubos interiores [m]
%  espesor_tubo      - Espesor de la pared de los tubos interiores [m]
%  d_i               - Diámetro interior de los tubos interiores [m]
%  p_c               - Número de pasos por carcasa/desagüe (-) [p_c = 1]
%  n_pt              - Número de tubos por paso (-) [n_pt = N]
%  L                 - Longitud axial del intercambiador [m]
%  n_m               - Coeficiente de rugosidad de Manning del PVC [s/m^(1/3)]
%  k_w               - Conductividad térmica del cobre [W/(m·K)]
%  tol_mf            - Tolerancia relativa para convergencia de mf (-)
%  tol_T             - Tolerancia absoluta para convergencia de temperaturas [K]
%  max_iter_ext      - Número máximo de iteraciones del bucle exterior (-)
%  max_iter_int      - Número máximo de iteraciones del bucle interior (-)
%  alpha_sub         - Factor de subrelajación numérica (-)
%  config_flujo      - Configuración de corrientes ('contracorriente' / 'equicorriente')
%
% VARIABLES CALCULADAS:
%  m_ducha           - Caudal másico total de agua de ducha [kg/s]
%  mf                - Caudal másico de agua fría por los N tubos [kg/s]
%  mc                - Caudal másico de agua de caldera hacia la válvula [kg/s]
%  Tfs, Tcs          - Temperaturas de salida de las corrientes fría y caliente [°C]
%  Tf_m, Tc_m        - Temperaturas medias de las corrientes fría y caliente [°C]
%  Tsi, Tse          - Temperaturas medias de pared interna y externa [°C]
%  hi, he            - Coeficientes convectivos interior y exterior [W/(m²·K)]
%  Re_i, Re_e        - Números de Reynolds interior y exterior (-)
%  Nu_i, Nu_e        - Números de Nusselt interior y exterior (-)
%  f_i, f_e          - Factores de fricción de Darcy interior y exterior (-)
%  h_libre           - Altura de lámina libre sin tubos [m]
%  h_star            - Altura de lámina libre con tubos sumergidos [m]
%  S_lp (A_libre)    - Superficie/Área libre de paso del agua residual [m²]
%  A_ocupada         - Área del segmento circular con agua y tubos [m²]
%  pct_llenado       - Grado de ocupación de la sección del desagüe [%]
%  D_fict (D)        - Diámetro del conducto ficticio exterior [m]
%  D_e               - Diámetro equivalente para el flujo exterior (D - d_e) [m]
%  P_tubos_mojado    - Perímetro mojado de los tubos sumergidos [m]
%  fraccion_mojada   - Fracción de área superficial exterior mojada de los tubos (-)
%  Ai, Ae            - Áreas totales de intercambio interior y exterior [m²]
%  UA                - Coeficiente global de transmisión de calor por área [W/K]
%  NTU               - Número de unidades de transferencia térmica (-)
%  eps_val           - Efectividad térmica del intercambiador (-)
%  Q_rec             - Potencia térmica instantánea recuperada [W]
%  ahorro_pct        - Porcentaje de ahorro energético respecto al caso base [%]
% =========================================================================

%% 2. DATOS DE ENTRADA (BLOQUE PARAMÉTRICO)
% -------------------------------------------------------------------------
Tcal             = 50.0;             % [°C] Temperatura agua de caldera
Tducha           = 45.0;             % [°C] Temperatura consigna en ducha
Tfe              = 10.0;             % [°C] Temperatura agua fría de red
V_ducha_Lmin     = 12.0;             % [L/min] Caudal nominal de ducha
deltaT_desague   = 5.0;              % [°C] Pérdida térmica en trayecto a desagüe
Tce              = Tducha - deltaT_desague; % [°C] Temperatura entrada desagüe (40 °C)

S                = 0.02;             % [-] Pendiente longitudinal del desagüe (2 %)
D_des            = 34.0e-3;          % [m] Diámetro interior del desagüe (34 mm)
N                = 3;                % [-] Número de tubos interiores
d_e              = 8.0e-3;           % [m] Diámetro exterior de tubos (8 mm)
espesor_tubo     = 1.0e-3;           % [m] Espesor de pared de tubos (1 mm)
d_i              = d_e - 2*espesor_tubo; % [m] Diámetro interior de tubos (6 mm)
p_c              = 1;                % [-] Número de pasos por carcasa/desagüe
n_pt             = N;                % [-] Número de tubos por paso
L                = 0.55;             % [m] Longitud axial del recuperador (0.55 m)
n_m              = 0.010;            % [s/m^(1/3)] Rugosidad de Manning (PVC liso)
k_w              = 385.0;            % [W/(m·K)] Conductividad térmica cobre

% Parámetros numéricos y tolerancias
tol_mf           = 1.0e-5;           % [-] Tolerancia relativa para convergencia de mf
tol_T            = 1.0e-3;           % [K] Tolerancia absoluta para temperaturas
max_iter_ext     = 60;               % [-] Límite de iteraciones del bucle exterior
max_iter_int     = 120;              % [-] Límite de iteraciones del bucle interior
alpha_sub        = 0.50;             % [-] Factor de subrelajación numérica
config_flujo     = 'contracorriente';% [-] 'contracorriente' (defecto) o 'equicorriente'

% Conversión de caudal volumétrico a caudal másico con densidad a Tducha
props_ducha = agua(Tducha);
m_ducha     = (V_ducha_Lmin / 60000) * props_ducha.rho; % [kg/s] Caudal másico total

fprintf('=========================================================================\n');
fprintf('  SIMULACIÓN TERMO-HIDRÁULICA: RECUPERADOR DE CALOR DE AGUA DE DUCHA    \n');
fprintf('=========================================================================\n');
fprintf('Configuración de flujo:       %s\n', upper(config_flujo));
fprintf('Caudal de ducha (m_ducha):    %.4f kg/s (%.1f L/min)\n', m_ducha, V_ducha_Lmin);
fprintf('Temperaturas fijas:           Tcal = %.1f °C | Tducha = %.1f °C | Tfe = %.1f °C | Tce = %.1f °C\n', ...
    Tcal, Tducha, Tfe, Tce);
fprintf('Geometría intercambiador:     D_des = %.1f mm | N = %d tubos | d_e = %.1f mm | d_i = %.1f mm | L = %.2f m\n', ...
    D_des*1000, N, d_e*1000, d_i*1000, L);
fprintf('Parámetros carcasa (GTCA):    p_c = %d paso | n_pt = %d tubos/paso\n', p_c, n_pt);
fprintf('=========================================================================\n\n');

%% 4. ALGORITMO TERMO-HIDRÁULICO DE DOBLE BUCLE
% =========================================================================

% -------------------------------------------------------------------------
% BUCLE EXTERIOR (Convergencia del caudal de agua fría mf)
% -------------------------------------------------------------------------
% PASO 1: Hipótesis inicial de mf
mf = 0.5 * m_ducha; % [kg/s] Inicialización al 50 % del caudal total

% Variables para registro de convergencia
hist_iter_ext = [];
hist_mf       = [];
hist_res_mf   = [];
hist_Tfs      = [];
hist_Tcs      = [];
hist_Tsi      = [];
hist_Tse      = [];
hist_Q        = [];

iter_ext = 0;
conv_ext = false;

fprintf('Iniciando iteraciones del Bucle Exterior (convergencia de mf)...\n');
fprintf('------------------------------------------------------------------------------------------------------------------------\n');
fprintf(' %-8s | %-8s | %-10s | %-8s | %-8s | %-8s | %-8s | %-10s | %-10s\n', ...
    'Iter.Ext', 'Iter.Int', 'mf [kg/s]', 'Tfs [°C]', 'Tcs [°C]', 'Tsi [°C]', 'Tse [°C]', 'Q [W]', 'Residuo mf');
fprintf('------------------------------------------------------------------------------------------------------------------------\n');

while ~conv_ext && (iter_ext < max_iter_ext)
    iter_ext = iter_ext + 1;
    
    % PASO 2: Caudal de caldera por balance de masa en la válvula mezcladora
    mc = m_ducha - mf; % [kg/s]
    
    % ---------------------------------------------------------------------
    % BUCLE INTERIOR (Convergencia simultánea de Tfs, Tcs, Tsi, Tse)
    % ---------------------------------------------------------------------
    % PASO 3: Hipótesis iniciales de temperaturas
    Tfs = Tfe;          % [°C] Hipótesis inicial Tfs = Tfe
    Tcs = Tce;          % [°C] Hipótesis inicial Tcs = Tce
    Tf_m_init = (Tfe + Tfs) / 2;
    Tc_m_init = (Tce + Tcs) / 2;
    Tsi = Tf_m_init + 0.5 * (Tc_m_init - Tf_m_init); % [°C] Hipótesis inicial pared interna
    Tse = Tc_m_init - 0.5 * (Tc_m_init - Tf_m_init); % [°C] Hipótesis inicial pared externa
    
    iter_int = 0;
    conv_int = false;
    
    while ~conv_int && (iter_int < max_iter_int)
        iter_int = iter_int + 1;
        
        % Temperaturas medias del fluido
        Tf_m = (Tfe + Tfs) / 2; % [°C]
        Tc_m = (Tce + Tcs) / 2; % [°C]
        
        % Propiedades termofísicas a temperatura media
        pf = agua(Tf_m);
        pc = agua(Tc_m);
        
        % -----------------------------------------------------------------
        % PASO 4: Coeficiente de película interior (hi) en cada tubo
        % -----------------------------------------------------------------
        mf_tubo = mf / N; % [kg/s] Caudal repartido por tubo
        Re_i = 4 * mf_tubo / (pi * d_i * pf.mu); % Reynolds interior
        p_si = agua(Tsi); % Propiedades en pared interior
        [Nu_i, reg_i, f_i] = correlacion_Nu(Re_i, pf.Pr, p_si.Pr, pf.mu, p_si.mu);
        hi = Nu_i * pf.k / d_i; % [W/(m²·K)]
        
        % -----------------------------------------------------------------
        % PASO 5: Geometría de lámina libre SIN tubos (Ecuación de Manning)
        % -----------------------------------------------------------------
        Q_c = m_ducha / pc.rho; % [m³/s] Caudal volumétrico del agua residual
        % Resolución numérica de la altura h_libre con fzero
        f_manning = @(h_val) manning_residual(h_val, D_des, n_m, S, Q_c);
        h_libre = fzero(f_manning, [1e-6, D_des * 0.999]);
        [A_libre, ~, ~] = manning_segmento(h_libre, D_des);
        
        % Superficie libre de paso (S_lp)
        S_lp = A_libre; % [m²]
        
        % -----------------------------------------------------------------
        % PASO 6: Efecto de los tubos y nueva altura de lámina (h*)
        % -----------------------------------------------------------------
        A_tubos = N * (pi * d_e^2 / 4); % [m²] Sección transversal de los tubos
        A_ocupada = A_libre + A_tubos;  % [m²] Área total del segmento ocupado
        
        % Búsqueda de la altura h* tal que el segmento circular tenga área A_ocupada
        f_area_target = @(h_val) segmento_area_func(h_val, D_des) - A_ocupada;
        h_star = fzero(f_area_target, [h_libre, D_des * 0.999]);
        pct_llenado = (A_ocupada / (pi * D_des^2 / 4)) * 100; % [%] Llenado
        
        % Comprobación de sumergencia según disposición radial en el fondo
        [P_tubos_mojado, fraccion_mojada, z_tubos_max, x_tubos, y_tubos] = ...
            disposicion_tubos(N, d_e, D_des, h_star);
        tubos_totalmente_mojados = (h_star >= z_tubos_max);
        
        % -----------------------------------------------------------------
        % PASO 7: Coeficiente de película exterior (he) - FORMULACIÓN GTCA
        % -----------------------------------------------------------------
        % 1. Diámetro del conducto ficticio (D) por el que circula el fluido exterior:
        %    D = sqrt( (4 * [p_c * S_lp + n_pt * pi * d_e^2 / 4]) / (pi * n_pt) )
        %    donde S_lp es el área libre de paso (A_libre), p_c es el número
        %    de pasos por carcasa y n_pt es el número de tubos por paso.
        D_fict = sqrt( (4 * (p_c * S_lp + n_pt * (pi * d_e^2 / 4))) / (pi * n_pt) ); % [m]
        
        % 2. Diámetro equivalente para el flujo exterior (D_e):
        %    D_e = D - d_e
        %    (Corresponde a la holgura hidráulica equivalente del espacio anular ficticio)
        D_e = D_fict - d_e; % [m]
        
        % 3. Velocidad media del flujo exterior y número de Reynolds:
        V_ext = Q_c / S_lp; % [m/s]
        Re_e  = pc.rho * V_ext * D_e / pc.mu; % Reynolds exterior con D_e
        
        % 4. Propiedades en pared y número de Nusselt exterior:
        p_se  = agua(Tse); % Propiedades a la temperatura supuesta Tse
        [Nu_e, reg_e, f_e] = correlacion_Nu(Re_e, pc.Pr, p_se.Pr, pc.mu, p_se.mu);
        
        % 5. Coeficiente de transferencia de calor exterior:
        he = Nu_e * pc.k / D_e; % [W/(m²·K)] con D_e
        
        % -----------------------------------------------------------------
        % PASO 8: Método eps-NTU
        % -----------------------------------------------------------------
        Ai = N * pi * d_i * L; % [m²] Área interior total
        Ae = N * pi * d_e * L * fraccion_mojada; % [m²] Área exterior activa
        
        % Resistencia de conducción radial en pared de cobre
        R_cond = log(d_e / d_i) / (2 * pi * k_w * L * N); % [K/W]
        
        % Coeficiente global UA
        UA = 1 / (1 / (hi * Ai) + R_cond + 1 / (he * Ae)); % [W/K]
        
        % Capacidades caloríficas
        C_f = mf * pf.cp;        % [W/K] Corriente fría
        C_c = m_ducha * pc.cp;   % [W/K] Corriente caliente
        
        % Efectividad y NTU
        [eps_val, C_min, C_max, Cr, NTU] = eps_NTU(UA, C_f, C_c, config_flujo);
        
        % Potencia térmica y nuevas temperaturas de salida
        Q_rec = eps_val * C_min * (Tce - Tfe); % [W]
        Tfs_calc = Tfe + Q_rec / C_f;          % [°C]
        Tcs_calc = Tce - Q_rec / C_c;          % [°C]
        
        % -----------------------------------------------------------------
        % PASO 9: Temperaturas de pared y convergencia del bucle interior
        % -----------------------------------------------------------------
        Tsi_calc = Tf_m + Q_rec / (hi * Ai);   % [°C] Pared interior
        Tse_calc = Tc_m - Q_rec / (he * Ae);   % [°C] Pared exterior
        
        % Residuos térmicos
        res_Tfs = abs(Tfs_calc - Tfs);
        res_Tcs = abs(Tcs_calc - Tcs);
        res_Tsi = abs(Tsi_calc - Tsi);
        res_Tse = abs(Tse_calc - Tse);
        max_res_T = max([res_Tfs, res_Tcs, res_Tsi, res_Tse]);
        
        if max_res_T < tol_T
            conv_int = true;
            Tfs = Tfs_calc;
            Tcs = Tcs_calc;
            Tsi = Tsi_calc;
            Tse = Tse_calc;
        else
            % Actualización con subrelajación
            Tfs = Tfs + alpha_sub * (Tfs_calc - Tfs);
            Tcs = Tcs + alpha_sub * (Tcs_calc - Tcs);
            Tsi = Tsi + alpha_sub * (Tsi_calc - Tsi);
            Tse = Tse + alpha_sub * (Tse_calc - Tse);
        end
    end
    
    % ---------------------------------------------------------------------
    % VUELTA AL BUCLE EXTERIOR (PASO 10: Actualización de mf)
    % ---------------------------------------------------------------------
    % Balance entálpico de la válvula mezcladora con mc = m_ducha - mf:
    % (m_ducha - mf)*Tcal + mf*Tfs = m_ducha*Tducha
    % => mf* = m_ducha * (Tcal - Tducha) / (Tcal - Tfs)
    mf_calc = m_ducha * (Tcal - Tducha) / (Tcal - Tfs); % [kg/s]
    res_mf  = abs(mf_calc - mf) / mf;                   % Residuo relativo
    
    % Impresión por consola del estado de la iteración
    fprintf(' %-8d | %-8d | %-10.5f | %-8.2f | %-8.2f | %-8.2f | %-8.2f | %-10.1f | %-10.2e\n', ...
        iter_ext, iter_int, mf, Tfs, Tcs, Tsi, Tse, Q_rec, res_mf);
    
    % Almacenamiento histórico
    hist_iter_ext(end+1) = iter_ext; %#ok<SAGROW>
    hist_mf(end+1)       = mf;       %#ok<SAGROW>
    hist_res_mf(end+1)   = res_mf;   %#ok<SAGROW>
    hist_Tfs(end+1)      = Tfs;      %#ok<SAGROW>
    hist_Tcs(end+1)      = Tcs;      %#ok<SAGROW>
    hist_Tsi(end+1)      = Tsi;      %#ok<SAGROW>
    hist_Tse(end+1)      = Tse;      %#ok<SAGROW>
    hist_Q(end+1)        = Q_rec;    %#ok<SAGROW>
    
    if res_mf < tol_mf
        conv_ext = true;
        mf = mf_calc;
    else
        % Actualización subrelajada de mf
        mf = mf + alpha_sub * (mf_calc - mf);
    end
end
fprintf('------------------------------------------------------------------------------------------------------------------------\n\n');

%% PASO 11: POTENCIA RECUPERADA FINAL Y RENDIMIENTO
% -------------------------------------------------------------------------
props_f_final = agua((Tfe + Tfs) / 2);
Q_final       = mf * props_f_final.cp * (Tfs - Tfe); % [W] Potencia recuperada

% Potencia requerida por la ducha sin recuperador
Q_demanda_ducha = m_ducha * props_ducha.cp * (Tducha - Tfe); % [W]
ahorro_pct      = (Q_final / Q_demanda_ducha) * 100;         % [%] Ahorro relativo

%% PASO 12: VERIFICACIÓN FINAL Y COMPROBACIÓN DE BALANCES
% -------------------------------------------------------------------------
% 1. Discrepancia del balance térmico global entre fluidos
Q_cedido_caliente  = m_ducha * pc.cp * (Tce - Tcs);
Q_recibido_frio    = mf * pf.cp * (Tfs - Tfe);
error_balance_term = abs(Q_cedido_caliente - Q_recibido_frio);

% 2. Verificación de mezcla en válvula
Tducha_mezcla      = (mc * Tcal + mf * Tfs) / m_ducha;
error_valvula      = abs(Tducha_mezcla - Tducha);

% 3. Verificación de temperaturas de pared finales
Tsi_verif = Tf_m + Q_final / (hi * Ai);
Tse_verif = Tc_m - Q_final / (he * Ae);
res_Tsi_final = abs(Tsi_verif - Tsi);
res_Tse_final = abs(Tse_verif - Tse);

%% VALIDACIONES CON MENSAJES DE AVISO (WARNINGS)
% -------------------------------------------------------------------------
if ~conv_ext
    warning('AVISO: El bucle exterior NO convergió tras alcanzar el límite de %d iteraciones.', max_iter_ext);
end
if ~conv_int
    warning('AVISO: El bucle interior NO convergió tras alcanzar el límite de %d iteraciones.', max_iter_int);
end
if pct_llenado > 100.0 || (h_star > D_des)
    warning('AVISO CRÍTICO: Porcentaje de llenado = %.1f %% (> 100 %%) o h* = %.2f mm > D_des = %.2f mm. Desagüe bajo carga hidrostática.', ...
        pct_llenado, h_star * 1000, D_des * 1000);
end
if NTU <= 0 || NTU > 10.0
    warning('AVISO: NTU = %.3f fuera del rango típico de diseño práctico (0 < NTU <= 10).', NTU);
end
if strcmp(reg_i, 'Turbulento') && (Re_i < 3000 || Re_i > 5e6 || pf.Pr < 0.5 || pf.Pr > 2000)
    warning('AVISO: Reynolds/Prandtl interior fuera del rango de validez de Gnielinski (3000 <= Re <= 5e6, 0.5 <= Pr <= 2000).');
end
if strcmp(reg_e, 'Turbulento') && (Re_e < 3000 || Re_e > 5e6 || pc.Pr < 0.5 || pc.Pr > 2000)
    warning('AVISO: Reynolds/Prandtl exterior fuera del rango de validez de Gnielinski (3000 <= Re <= 5e6, 0.5 <= Pr <= 2000).');
end

%% =========================================================================
% 5. PRESENTACIÓN DE RESULTADOS FINALES POR CONSOLA
% =========================================================================
fprintf('=========================================================================\n');
fprintf('                     RESULTADOS FINALES DE LA SIMULACIÓN                 \n');
fprintf('=========================================================================\n');
fprintf('BALANCE DE CAUDALES Y VÁLVULA MEZCLADORA:\n');
fprintf('  - Caudal total en ducha (m_ducha):    %8.5f kg/s   (%5.2f L/min)\n', m_ducha, V_ducha_Lmin);
fprintf('  - Caudal frío de red (mf):            %8.5f kg/s   (%5.2f L/min)\n', mf, (mf / pf.rho) * 60000);
fprintf('  - Caudal caliente caldera (mc):       %8.5f kg/s   (%5.2f L/min)\n', mc, (mc / props_ducha.rho) * 60000);
fprintf('  - Fracción de agua fría precalentada: %8.2f %%\n', (mf / m_ducha) * 100);
fprintf('-------------------------------------------------------------------------\n');
fprintf('TEMPERATURAS Y RENDIMIENTO TÉRMICO:\n');
fprintf('  - Temp. salida agua fría (Tfs):       %8.2f °C     (Salto térmico: +%.2f °C)\n', Tfs, Tfs - Tfe);
fprintf('  - Temp. salida agua caliente (Tcs):   %8.2f °C     (Salto térmico: -%.2f °C)\n', Tcs, Tce - Tcs);
fprintf('  - Temp. media pared interior (Tsi):   %8.2f °C\n', Tsi);
fprintf('  - Temp. media pared exterior (Tse):   %8.2f °C\n', Tse);
fprintf('  - Potencia recuperada (Q):            %8.2f W      (%5.3f kW)\n', Q_final, Q_final / 1000);
fprintf('  - Demanda térmica sin recuperador:    %8.2f W      (%5.3f kW)\n', Q_demanda_ducha, Q_demanda_ducha / 1000);
fprintf('  - Ahorro energético relativo:         %8.2f %%\n', ahorro_pct);
fprintf('-------------------------------------------------------------------------\n');
fprintf('COEFICIENTES CONVECTIVOS Y REGÍMENES DE FLUJO:\n');
fprintf('  - Corriente interior (por tubo):      Re_i = %-7.1f | Nu_i = %-5.2f | hi = %7.1f W/(m²·K) [%s]\n', ...
    Re_i, Nu_i, hi, reg_i);
fprintf('  - Corriente exterior (desagüe):       Re_e = %-7.1f | Nu_e = %-5.2f | he = %7.1f W/(m²·K) [%s]\n', ...
    Re_e, Nu_e, he, reg_e);
fprintf('  - Factor de fricción interior (f_i):  %8.5f\n', f_i);
fprintf('  - Factor de fricción exterior (f_e):  %8.5f\n', f_e);
fprintf('-------------------------------------------------------------------------\n');
fprintf('PARÁMETROS HIDRÁULICOS DEL DESAGÜE Y ÁREA LIBRE:\n');
fprintf('  - Área libre de paso (Slp = A_libre): %8.6e m² (%7.2f mm²)\n', S_lp, S_lp * 1e6);
fprintf('  - Altura lámina libre sin tubos (h):  %8.2f mm\n', h_libre * 1000);
fprintf('  - Altura lámina libre con tubos (h*): %8.2f mm\n', h_star * 1000);
fprintf('  - Cota superior de los tubos:         %8.2f mm\n', z_tubos_max * 1000);
fprintf('  - Estado de inmersión de tubos:       %s (Fracción mojada = %.1f %%)\n', ...
    char(ternario(tubos_totalmente_mojados, "Totalmente sumergidos", "Parcialmente sumergidos")), fraccion_mojada * 100);
fprintf('  - Porcentaje de llenado sección:      %8.2f %%\n', pct_llenado);
fprintf('  - Diámetro conducto ficticio (D):     %8.2f mm     (%8.5f m)\n', D_fict * 1000, D_fict);
fprintf('  - Diámetro equivalente flujo (De):    %8.2f mm     (%8.5f m)\n', D_e * 1000, D_e);
fprintf('  - Velocidad del flujo exterior:       %8.3f m/s\n', V_ext);
fprintf('-------------------------------------------------------------------------\n');
fprintf('PARÁMETROS TÉRMICOS GLOBALES (eps-NTU):\n');
fprintf('  - Coeficiente global UA:              %8.2f W/K\n', UA);
fprintf('  - Número de unidades transferencia:   %8.3f (NTU)\n', NTU);
fprintf('  - Relación de capacidades (Cr):       %8.3f (Cmin = %.1f W/K, Cmax = %.1f W/K)\n', Cr, C_min, C_max);
fprintf('  - Efectividad térmica (epsilon):      %8.3f (%.1f %%)\n', eps_val, eps_val * 100);
fprintf('-------------------------------------------------------------------------\n');
fprintf('VERIFICACIÓN NUMÉRICA Y RESIDUOS FINALES:\n');
fprintf('  - Discrepancia balance térmico:       %8.2e W\n', error_balance_term);
fprintf('  - Discrepancia mezcla en ducha:       %8.2e K\n', error_valvula);
fprintf('  - Residuo final de Tsi:               %8.2e K\n', res_Tsi_final);
fprintf('  - Residuo final de Tse:               %8.2e K\n', res_Tse_final);
fprintf('  - Residuo relativo final de mf:       %8.2e (-)\n', res_mf);
fprintf('=========================================================================\n\n');

%% =========================================================================
% GRÁFICAS DE RESULTADOS
% =========================================================================
fig = figure('Name', 'Recuperador de Calor de Agua de Ducha - Resultados', ...
             'NumberTitle', 'off', 'Color', 'w', 'Position', [80, 80, 1150, 750]);

% (a1) Convergencia de caudal y residuos
subplot(2, 2, 1);
yyaxis left;
plot(hist_iter_ext, hist_mf * 1000, '-o', 'Color', [0.0, 0.45, 0.74], 'LineWidth', 1.8, 'MarkerFaceColor', [0.0, 0.45, 0.74]);
ylabel('Caudal frío m_f [g/s]', 'FontWeight', 'bold');
grid on;
yyaxis right;
semilogy(hist_iter_ext, hist_res_mf, '-s', 'Color', [0.85, 0.33, 0.10], 'LineWidth', 1.8, 'MarkerFaceColor', [0.85, 0.33, 0.10]);
ylabel('Residuo relativo m_f [-]', 'FontWeight', 'bold');
xlabel('Iteración exterior', 'FontWeight', 'bold');
title('(a1) Convergencia del bucle exterior (m_f)', 'FontSize', 11, 'FontWeight', 'bold');

% (a2) Evolución de temperaturas
subplot(2, 2, 2);
plot(hist_iter_ext, hist_Tfs, '-o', 'Color', [0.0, 0.5, 0.8], 'LineWidth', 1.6, 'DisplayName', 'T_{fs} (Salida fría)');
hold on;
plot(hist_iter_ext, hist_Tcs, '-s', 'Color', [0.85, 0.2, 0.2], 'LineWidth', 1.6, 'DisplayName', 'T_{cs} (Salida caliente)');
plot(hist_iter_ext, hist_Tsi, '--^', 'Color', [0.2, 0.7, 0.3], 'LineWidth', 1.4, 'DisplayName', 'T_{si} (Pared interior)');
plot(hist_iter_ext, hist_Tse, '--v', 'Color', [0.9, 0.5, 0.0], 'LineWidth', 1.4, 'DisplayName', 'T_{se} (Pared exterior)');
hold off;
grid on;
xlabel('Iteración exterior', 'FontWeight', 'bold');
ylabel('Temperatura [°C]', 'FontWeight', 'bold');
title('(a2) Evolución de temperaturas', 'FontSize', 11, 'FontWeight', 'bold');
legend('Location', 'east', 'FontSize', 9);

% (b) Perfil longitudinal de temperaturas a lo largo de L
subplot(2, 2, 3);
z_coord = linspace(0, L, 100); % [m] Coordenada axial longitudinal
k_theta = (UA / L) * (1 / C_c - 1 / C_f);
if strcmpi(config_flujo, 'contracorriente')
    % Contracorriente: Caliente fluye de z = 0 a L ; Frío fluye de z = L a 0
    % Condiciones frontera: Tc(0) = Tce, Tf(0) = Tfs, Tc(L) = Tcs, Tf(L) = Tfe
    theta_0 = Tce - Tfs;
    if abs(k_theta) < 1e-8
        T_c_z = Tce - (Q_final / (C_c * L)) * z_coord;
        T_f_z = Tfs - (Q_final / (C_f * L)) * z_coord;
    else
        T_c_z = Tce - (UA / (L * C_c * k_theta)) * theta_0 * (1 - exp(-k_theta * z_coord));
        T_f_z = T_c_z - theta_0 * exp(-k_theta * z_coord);
    end
    plot(z_coord, T_c_z, 'r-', 'LineWidth', 2.0, 'DisplayName', 'Agua caliente (desagüe) \rightarrow');
    hold on;
    plot(z_coord, T_f_z, 'b-', 'LineWidth', 2.0, 'DisplayName', 'Agua fría (tubos) \leftarrow');
    hold off;
    xlabel('Posición axial z [m] (0 = entrada desagüe, L = salida desagüe)', 'FontWeight', 'bold');
else
    % Equicorriente: Ambas corrientes entran conjuntamente en z = 0
    k_eq = (UA / L) * (1 / C_c + 1 / C_f);
    delta_T0 = Tce - Tfe;
    T_c_z = Tce - (C_f / (C_c + C_f)) * delta_T0 * (1 - exp(-k_eq * z_coord));
    T_f_z = Tfe + (C_c / (C_c + C_f)) * delta_T0 * (1 - exp(-k_eq * z_coord));
    plot(z_coord, T_c_z, 'r-', 'LineWidth', 2.0, 'DisplayName', 'Agua caliente (desagüe) \rightarrow');
    hold on;
    plot(z_coord, T_f_z, 'b-', 'LineWidth', 2.0, 'DisplayName', 'Agua fría (tubos) \rightarrow');
    hold off;
    xlabel('Posición axial z [m] (Entrada común en z = 0)', 'FontWeight', 'bold');
end
grid on;
ylabel('Temperatura [°C]', 'FontWeight', 'bold');
title(sprintf('(b) Perfil térmico a lo largo de L (%s)', config_flujo), 'FontSize', 11, 'FontWeight', 'bold');
legend('Location', 'best', 'FontSize', 9);

% (c) Sección transversal del desagüe y lámina de agua
subplot(2, 2, 4);
cla; hold on; axis equal;
R_des = D_des / 2;
ang_circ = linspace(0, 2*pi, 200);

% Pared de PVC del desagüe
plot(R_des * 1000 * cos(ang_circ), R_des * 1000 * sin(ang_circ), ...
    'Color', [0.4, 0.4, 0.4], 'LineWidth', 3.5, 'DisplayName', 'Pared desagüe PVC');

% Región de lámina de agua con tubos sumergidos (h*)
y_fondo = -R_des;
y_superficie = y_fondo + h_star;
theta_agua = 2 * acos(1 - h_star / R_des);
ang_agua = linspace(-pi/2 - theta_agua/2, -pi/2 + theta_agua/2, 100);
x_arco_agua = R_des * cos(ang_agua);
y_arco_agua = R_des * sin(ang_agua);

% Polígono de agua caliente en lámina libre
fill([x_arco_agua, x_arco_agua(1)] * 1000, [y_arco_agua, y_superficie] * 1000, ...
    [0.30, 0.75, 0.95], 'FaceAlpha', 0.55, 'EdgeColor', [0.1, 0.5, 0.8], 'LineWidth', 1.5, ...
    'DisplayName', sprintf('Lámina de agua (h* = %.1f mm)', h_star*1000));

% Línea de nivel de agua sin tubos (referencia h_libre)
y_sin_tubos = y_fondo + h_libre;
plot([-R_des, R_des] * 1000, [y_sin_tubos, y_sin_tubos] * 1000, 'k--', ...
    'LineWidth', 1.2, 'DisplayName', sprintf('Nivel sin tubos (h = %.1f mm)', h_libre*1000));

% Dibujo de los N tubos interiores de cobre
r_ext = d_e / 2;
r_int = d_i / 2;
for i = 1:N
    % Anillo de pared de cobre
    fill((x_tubos(i) + r_ext * cos(ang_circ)) * 1000, (y_tubos(i) + r_ext * sin(ang_circ)) * 1000, ...
        [0.85, 0.53, 0.28], 'EdgeColor', [0.65, 0.35, 0.15], 'LineWidth', 1.4, ...
        'HandleVisibility', ternario(i==1, 'on', 'off'), 'DisplayName', 'Tubos cobre (Ø8 mm)');
    % Núcleo de agua fría
    fill((x_tubos(i) + r_int * cos(ang_circ)) * 1000, (y_tubos(i) + r_int * sin(ang_circ)) * 1000, ...
        [0.10, 0.30, 0.65], 'EdgeColor', 'none', ...
        'HandleVisibility', ternario(i==1, 'on', 'off'), 'DisplayName', 'Agua fría interior (Ø6 mm)');
end

% Límites y formato
xlim([-R_des * 1.25, R_des * 1.25] * 1000);
ylim([-R_des * 1.25, R_des * 1.25] * 1000);
xlabel('Anchura [mm]', 'FontWeight', 'bold');
ylabel('Altura [mm]', 'FontWeight', 'bold');
title('(c) Sección transversal del desagüe', 'FontSize', 11, 'FontWeight', 'bold');
legend('Location', 'northoutside', 'FontSize', 8, 'NumColumns', 2);
grid on; hold off;


%% =========================================================================
% 6. SUPOSICIONES Y LIMITACIONES DEL MODELO
% =========================================================================
% 1. Régimen permanente estacionario: Se asume que el caudal de ducha y la
%    demanda térmica son estables en el tiempo durante el uso analizado.
% 2. Hidráulica de lámina libre por Manning: El flujo de agua caliente se
%    modela en régimen uniforme y permanente mediante la ecuación de Manning.
%    La presencia de los N tubos se traduce geométricamente en un volumen
%    ocupado que eleva la lámina a h* y añade perímetro mojado de fricción.
% 3. Formulación del diámetro equivalente GTCA: Se adopta el modelo anular
%    coaxial ficticio de paso único, donde cada tubo cuenta con una sección
%    anular exterior equivalente de diámetro D = sqrt([4*(pc*Slp + npt*pi*de^2/4)] / [pi*npt]),
%    resultando un diámetro equivalente de holgura De = D - de.
% 4. Disposición geométrica de los tubos: Se asume que los tubos descansan
%    en una cuna radial sobre el fondo del desagüe con una separación de
%    0.5 mm respecto a la pared y 1.5 mm entre tubos contiguos, permitiendo
%    la circulación de agua a su alrededor.
% 5. Aislamiento exterior: La tubería de desagüe de PVC se modela como
%    adiabática hacia el entorno exterior (pérdidas al forjado o aire nulas).
% =========================================================================


%% =========================================================================
% FUNCIONES LOCALES AL FINAL DEL ARCHIVO
% =========================================================================

function props = agua(T_C)
    % =====================================================================
    % PROPIEDADES TERMOFÍSICAS DEL AGUA LÍQUIDA (0 a 100 °C, 1 atm)
    % =====================================================================
    % FUENTES BIBLIOGRÁFICAS Y AJUSTES POLINÓMICOS:
    % - Densidad (rho): Formulación basada en Tanaka et al. (2001) / IAPWS.
    %   Ajuste polinómico de 5° orden con error relativo < 0.005 %.
    % - Calor específico (cp): Polinomio estándar para agua líquida a 1 atm.
    % - Viscosidad dinámica (mu): Ecuación de Vogel (VDI-Wärmeatlas, 10ª Ed.).
    % - Conductividad térmica (k): Ramires et al. (1995) / Norma IAPWS.
    % - Número de Prandtl (Pr): Pr = mu * cp / k.
    % Rango de validez: 0 °C <= T_C <= 100 °C. Entrada: T_C [°C] (escalar).
    % =====================================================================
    T = max(min(T_C, 100.0), 0.0); % Acotación preventiva al rango líquido
    
    % Densidad [kg/m³]
    props.rho = 999.84 + 0.067932*T - 0.0090953*(T^2) + 0.00010017*(T^3) ...
                - 1.1201e-6*(T^4) + 6.5363e-9*(T^5);
            
    % Calor específico a presión constante [J/(kg·K)]
    props.cp  = 4217.4 - 3.720283*T + 0.1412855*(T^2) - 2.654387e-3*(T^3) ...
                + 2.09186e-5*(T^4);
            
    % Viscosidad dinámica [Pa·s]
    props.mu  = 2.414e-5 * (10^(247.8 / (T + 133.15)));
    
    % Conductividad térmica [W/(m·K)]
    props.k   = 0.565 + 0.00263638*T - 0.00001251*(T^2) - 1.515e-8*(T^3);
    
    % Número de Prandtl [-]
    props.Pr  = props.mu * props.cp / props.k;
end

function [A, P, Rh, theta] = manning_segmento(h, D)
    % =====================================================================
    % GEOMETRÍA DE UN SEGMENTO CIRCULAR PARCIALMENTE LLENO
    % =====================================================================
    % Ecuaciones:
    %   Ángulo central: theta = 2 * acos(1 - 2*h/D)   [rad]
    %   Área transversal: A = (D^2 / 8) * (theta - sin(theta)) [m²]
    %   Perímetro mojado de pared: P = (D / 2) * theta [m]
    %   Radio hidráulico: Rh = A / P [m]
    % =====================================================================
    if h <= 0
        A = 1e-14; P = 1e-14; Rh = 1e-14; theta = 0; return;
    end
    if h >= D
        A = pi * (D^2) / 4; P = pi * D; Rh = D / 4; theta = 2*pi; return;
    end
    
    theta = 2 * acos(1 - 2 * (h / D));
    A     = (D^2 / 8) * (theta - sin(theta));
    P     = (D / 2) * theta;
    Rh    = A / P;
end

function res = manning_residual(h, D, n_m, S, Q_target)
    % Residuo de caudal de Manning para resolución por fzero
    [A, ~, Rh, ~] = manning_segmento(h, D);
    Q_calc = (1 / n_m) * A * (Rh^(2/3)) * sqrt(S);
    res = Q_calc - Q_target;
end

function A = segmento_area_func(h, D)
    % Función auxiliar que devuelve el área transversal a altura h
    [A, ~, ~, ~] = manning_segmento(h, D);
end

function [P_tubos_mojado, fraccion_mojada, z_tubos_max, x_tubos, y_tubos] = ...
    disposicion_tubos(N, d_e, D_des, h_star)
    % =====================================================================
    % DISTRIBUCIÓN RADIAL DE LOS TUBOS EN EL FONDO Y CÁLCULO DE INMERSIÓN
    % =====================================================================
    % Los N tubos descansan en disposición radial simétrica sobre el fondo
    % del desagüe con separación mínima al fondo (gap_fondo = 0.5 mm) y entre
    % tubos contiguos (gap_entre = 1.5 mm).
    % Origen de coordenadas: centro de la sección circular del desagüe (0, 0).
    % Fondo del desagüe: y = -R_des.
    % =====================================================================
    R_des = D_des / 2;
    re    = d_e / 2;
    gap_fondo = 0.0005; % [m] 0.5 mm separación al fondo
    gap_entre = 0.0015; % [m] 1.5 mm separación física entre tubos
    
    R_centro = R_des - re - gap_fondo;
    sin_val  = (re + gap_entre / 2) / R_centro;
    sin_val  = min(max(sin_val, -1.0), 1.0);
    d_theta  = 2 * asin(sin_val);
    
    x_tubos = zeros(1, N);
    y_tubos = zeros(1, N);
    
    P_tubos_mojado = 0.0;
    z_tubos_max    = 0.0;
    
    for i = 1:N
        theta_i = (i - 1 - (N - 1) / 2) * d_theta;
        x_tubos(i) =  R_centro * sin(theta_i);
        y_tubos(i) = -R_centro * cos(theta_i);
        
        % Cotas respecto al fondo más bajo del desagüe (y = -R_des)
        z_inf_i = R_des + y_tubos(i) - re;
        z_sup_i = R_des + y_tubos(i) + re;
        if z_sup_i > z_tubos_max
            z_tubos_max = z_sup_i;
        end
        
        % Altura local de agua respecto a la generatriz inferior del tubo i
        h_loc_i = h_star - z_inf_i;
        if h_loc_i >= d_e
            % Tubo totalmente sumergido
            P_i = pi * d_e;
        elseif h_loc_i > 0
            % Tubo parcialmente sumergido
            beta_i = 2 * acos(1 - h_loc_i / re);
            P_i = re * beta_i;
        else
            P_i = 0.0;
        end
        P_tubos_mojado = P_tubos_mojado + P_i;
    end
    
    fraccion_mojada = P_tubos_mojado / (N * pi * d_e);
end

function [Nu, regimen, f] = correlacion_Nu(Re, Pr, Pr_wall, mu, mu_wall)
    % =====================================================================
    % CORRELACIÓN DE TRANSFERENCIA DE CALOR CONVECTIVO (NUSSELT)
    % =====================================================================
    % 1. Régimen Turbulento (Re >= 4000):
    %    Factor de fricción de Petukhov (1970):
    %      f = (0.79 * ln(Re) - 1.64)^(-2)
    %    Correlación de Gnielinski (1976) con corrección por propiedades en pared:
    %      Nu = [(f/8)*(Re - 1000)*Pr] / [1 + 12.7*sqrt(f/8)*(Pr^(2/3) - 1)] * (Pr/Pr_wall)^0.11
    % 2. Régimen Laminar (Re < 2300):
    %      Nu = 3.66 con factor de corrección de pared de Sieder-Tate (mu/mu_wall)^0.14
    %      f = 64 / Re
    % 3. Régimen de Transición (2300 <= Re < 4000):
    %    Interpolación lineal continua entre Nu_lam(2300) y Nu_turb(4000).
    % =====================================================================
    f_petukhov = @(re_val) (0.79 * log(re_val) - 1.64)^(-2);
    gnielinski = @(re_val, pr_b, pr_w) ...
        ((f_petukhov(re_val) / 8) * (re_val - 1000) * pr_b) / ...
        (1 + 12.7 * sqrt(f_petukhov(re_val) / 8) * (pr_b^(2/3) - 1)) * ((pr_b / pr_w)^0.11);
    
    if Re >= 4000
        f       = f_petukhov(Re);
        Nu      = gnielinski(Re, Pr, Pr_wall);
        regimen = 'Turbulento';
    elseif Re < 2300
        f       = 64 / max(Re, 1.0);
        Nu      = 3.66 * ((mu / mu_wall)^0.14);
        regimen = 'Laminar';
    else
        f_4000  = f_petukhov(4000);
        Nu_lam  = 3.66 * ((mu / mu_wall)^0.14);
        Nu_turb = gnielinski(4000, Pr, Pr_wall);
        Nu      = Nu_lam + (Re - 2300) / (4000 - 2300) * (Nu_turb - Nu_lam);
        f       = 64 / 2300 + (Re - 2300) / (4000 - 2300) * (f_4000 - 64 / 2300);
        regimen = 'Transición';
    end
end

function [eps_val, C_min, C_max, Cr, NTU] = eps_NTU(UA, C_f, C_c, config_flujo)
    % =====================================================================
    % MÉTODO EPSILON-NTU PARA INTERCAMBIADORES DE CALOR
    % =====================================================================
    C_min = min(C_f, C_c);
    C_max = max(C_f, C_c);
    Cr    = C_min / C_max;
    NTU   = UA / C_min;
    
    if strcmpi(config_flujo, 'contracorriente')
        if abs(1.0 - Cr) < 1.0e-5
            eps_val = NTU / (1.0 + NTU);
        else
            gamma   = exp(-NTU * (1.0 - Cr));
            eps_val = (1.0 - gamma) / (1.0 - Cr * gamma);
        end
    else % Equicorriente / Flujo paralelo
        eps_val = (1.0 - exp(-NTU * (1.0 + Cr))) / (1.0 + Cr);
    end
    
    % Acotación física de la efectividad [0, 1]
    eps_val = max(min(eps_val, 1.0), 0.0);
end

function out = ternario(cond, val_true, val_false)
    % Operador ternario auxiliar
    if cond
        out = val_true;
    else
        out = val_false;
    end
end
