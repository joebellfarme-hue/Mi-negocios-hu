import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types';

interface GuideLesson {
  id: string;
  tag: string;
  title: string;
  targetTab: ActiveTab;
  targetLabel: string;
  summary: string;
  steps: string[];
  example: string;
  keywords?: string;
}

const CLIENT_CASHIER_LESSONS: GuideLesson[] = [
  {
    id: 'cashier_shift_rate',
    tag: 'Inicio y Turno',
    title: '1. Recibir Gaveta, Entrar en Turno y Confirmar Tasa del Día',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Al iniciar tu jornada ves cuánto efectivo en $ y Bs dejó el turno anterior, confirmas lo recibido en gaveta y verificas la tasa de cambio del día.',
    steps: [
      'Si trabajas desde tu propio teléfono o PC web, entra con el correo Google autorizado por el Administrador; o selecciona tu usuario directamente en el equipo principal.',
      'Revisa la tarjeta «Efectivo en Gaveta al Recibir Turno» con el monto en $ y Bs entregado por el turno previo (puedes ajustarlo si contaste otro fondo inicial) e ingresa tu clave.',
      'Confirma la tasa BCV/$ del día en la barra superior. Tu sesión se mantiene abierta aunque recargues la pantalla hasta que pulses «Cerrar Turno (Salir)».',
    ],
    example:
      'María recibe $40,00 y 2.500,00 Bs en gaveta al iniciar su Turno Mañana; todo lo que cobre o retire queda comparado contra ese fondo inicial.',
    keywords: 'turno gaveta tasa dolar bcv iniciar sesion clave efectivo inicial',
  },
  {
    id: 'cashier_micro_retail_cigarettes',
    tag: 'Unidades Sueltas',
    title: '2. Cómo Vender 1 Solo Cigarrillo, Caramelos, Cajetillas o Brazos',
    targetTab: 'caja',
    targetLabel: 'Probar en Caja',
    summary:
      'Vende productos fraccionados por unidad suelta, cajetilla completa o brazo sin equivocarte con el precio ni descuadrar la mercancía sellada.',
    steps: [
      'En Caja escribe el nombre del producto (ej. «Consul», «Belmont», «Caramelo») o su Código Corto de 2–4 letras (ej. «CS1») si no tiene código de barras.',
      'Debajo del producto verás los botones rápidos de presentación: «+1 Unid. suelta» (1 solo cigarrillo), «+1 Cajetilla» (paquete completo) o «+1 Brazo» (cartón).',
      '¿Qué pasa si vendes 1 solo cigarrillo y no había ninguna cajetilla abierta? El sistema abre automáticamente 1 cajetilla sellada (ej. pasa de 10 selladas a 9 selladas + 19 unidades sueltas disponibles) y cobra el precio exacto de 1 unidad.',
      'Si luego otro cliente compra 1 cajetilla completa, la app descuenta 1 cajetilla sellada y mantiene intactos los cigarrillos sueltos de la cajetilla que ya estaba abierta.',
    ],
    example:
      'Un cliente pide 2 cigarrillos Consul sueltos ($0,25 c/u) y 1 cajetilla Belmont ($4,50). Tocas dos veces «+1 Unid. suelta» en Consul y una vez «+1 Cajetilla» en Belmont: cobra $5,00 exactos y el inventario queda cuadrado por sueltas y selladas.',
    keywords: 'cigarrillo cigarro suelto sueltos unidad cajetilla brazo caramelo galleta chupeta fraccionada codigo corto sin barra',
  },
  {
    id: 'cashier_caja_pos_scale',
    tag: 'Venta en Caja',
    title: '3. Buscar por Código de Barras, Pesar en Balanza (Kg) y Combos',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Agrega artículos por cámara o pistola USB, pesa queso o charcutería por gramos/monto y factura combos armados en un toque.',
    steps: [
      'Pulsa el ícono de código de barras en el buscador de Caja para escanear con la cámara o pasa tu pistola USB para agregar productos al carrito al instante.',
      'En productos por peso («Kg» como queso, jamón o granos), al tocarlos se abre la balanza rápida: puedes escribir los gramos/kilos exactos (ej. 0.250 Kg) o el monto en $ / Bs que pide el cliente.',
      'Si el negocio tiene Combos o Kits activos (ej. Combo para el Desayuno), tócalo en la franja superior de Caja para sumar todos sus ingredientes de una vez.',
    ],
    example:
      'Un cliente pide «200 Bs de queso blanco» y «1 refresco»: tocas el queso, escribes 200 Bs en la balanza para calcular el peso exacto, agregas el refresco y cobras sin usar calculadora aparte.',
    keywords: 'escaner camara pistola codigo barras balanza kilo gramo peso queso combo kit caja vender',
  },
  {
    id: 'cashier_payments_withdrawals',
    tag: 'Cobro y Vuelto',
    title: '4. Cobrar Simple o Mixto, Dar Vuelto, Retiros y Ticket Térmico',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Acepta pagos combinados ($ + Bs + Pago Móvil + Punto), calcula el vuelto exacto, registra salidas de caja e imprime en 58/80mm o PDF.',
    steps: [
      'Elige 1 método de pago (Divisas $, Efectivo Bs, Pago Móvil, Biopago, Transferencia, Punto) o activa «+ Pago mixto» para combinar monedas en la misma factura.',
      'Si el cliente entrega un billete mayor al total, ingresa lo recibido y la app calcula cuánto vuelto entregar en $ o en Bs según la tasa activa.',
      'En Vista Previa puedes guardar/enviar PDF o imprimir directo en impresora térmica Bluetooth 58mm/80mm. Si el dueño saca efectivo en turno, anótalo en «Salida / Retiro» para que no te falte en el arqueo.',
    ],
    example:
      'Una compra da $12,00: el cliente paga $10,00 en efectivo y el resto en Pago Móvil en Bs. Con «+ Pago mixto» la venta queda exacta y el ticket detalla ambos pagos.',
    keywords: 'cobrar pago mixto vuelto cambio efectivo divisas pago movil punto retiro salida ticket pdf impresora bluetooth',
  },
  {
    id: 'cashier_fiados',
    tag: 'Fiados',
    title: '5. Anotar Fiados, Cobrar por WhatsApp y Registrar Abonos',
    targetTab: 'fia',
    targetLabel: 'Ir a Fiados',
    summary:
      'Lleva el control de cuentas fiadas descontando inventario al instante y registra abonos parciales o totales.',
    steps: [
      'En la pestaña Fiados escribe o elige el nombre del cliente, agrega uno o varios productos y guarda la cuenta fiada.',
      'Toca el ícono de recibo/WhatsApp junto a «Abonar» para enviar al cliente su estado de cuenta claro y sin discusiones.',
      'Cuando abone parte o el total, pulsa «Abonar», coloca el monto en $ y marca si ese efectivo entra a la Caja de tu turno actual.',
    ],
    example:
      'Si Rosa debe $18,00 y abona $8,00 hoy en efectivo, su deuda baja a $10,00 y los $8,00 se suman automáticamente a tu balance de Caja.',
    keywords: 'fiado fiados credito cliente abono deuda whatsapp cobrar',
  },
  {
    id: 'cashier_arqueo_cierre',
    tag: 'Arqueo y Cierre',
    title: '6. Consultar Inventario, Mi Clave y Arqueo al Cerrar Turno',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Consulta precios y existencias A–Z, protege tu contraseña en «Mi Clave» y realiza tu arqueo de gaveta al entregar el turno.',
    steps: [
      'En Inventarios puedes revisar precios, existencias y presentaciones sueltas/selladas ordenadas de la A a la Z (sin riesgo de alterar costos por error).',
      'Antes de irte, abre «Cuadre de Caja (PDF / Arqueo)» en Caja, filtra tu turno y entra a «Arqueo y Entrega de Gaveta».',
      'Escribe los dólares contados, bolívares en efectivo y cierre del punto de venta: el sistema compara contra lo esperado e indica si está CUADRADO, SOBRANTE o FALTANTE.',
    ],
    example:
      'Pedro termina su Turno Tarde, declara sus billetes y lote de punto, guarda el Arqueo CUADRADO e imprime el cierre para el Turno Noche.',
    keywords: 'arqueo cierre cuadre caja entregar turno mi clave consultar inventario',
  },
];

const ADMIN_OWNER_LESSONS: GuideLesson[] = [
  {
    id: 'admin_modes_security',
    tag: '1. Inicio y Modos',
    title: '1. Modos Nube vs. Sin Conexión, Puesto Comercial y Capacitación',
    targetTab: 'set',
    targetLabel: 'Ir a Ajustes',
    summary:
      'Configura cómo trabaja tu negocio (Nube multidispositivo o Sin Conexión), cambia entre Local o Ruta / Puesto Comercial y practica sin riesgo.',
    steps: [
      'El modo «Entrar con Google (Nube · Multidispositivo)» sincroniza varios teléfonos/PC al instante; el modo «Sin Conexión» guarda todo en tu teléfono sin pedir correo (y luego en Ajustes puedes vincular tu Google sin duplicar datos).',
      'En la barra superior cambia entre «Local / Negocio / Abasto» y «Ambulante / Ruta / Puesto Comercial» (que habilita tu lista de Carga del Día para ventas fuera del local).',
      '¿Quieres enseñar a un empleado o probar cómo vender sin dañar tu inventario real? En Ajustes activa el «Modo Capacitación / Prueba» (barra amarilla superior): todo lo que hagas allí es simulado.',
    ],
    example:
      'Empiezas 2 días Sin Conexión con 40 productos; luego vinculas tu Gmail en Ajustes y esos 40 productos, ventas y fiados se suben completos a tu cuenta en la nube.',
    keywords: 'nube sin conexion local google vincular modo ruta puesto comercial capacitacion prueba entrenar',
  },
  {
    id: 'admin_inventory',
    tag: '2. Cargar Inventario',
    title: '2. Cargar Productos, Bultos, Costos, Códigos de Barras y Lotes FIFO',
    targetTab: 'inv',
    targetLabel: 'Ir a Inventarios',
    summary:
      'Registra mercancía nueva por unidad o por bulto/caja completa con cálculo automático de costo, precio sugerido por % y control de vencimiento.',
    steps: [
      'En Inventarios toca «+ Agregar / Cargar Producto». Escanea el código de barras con la cámara o pistola USB: si ya existe, el formulario lo selecciona automáticamente para sumarle nueva mercancía.',
      'Activa el modo «Compra por Bulto / Caja» para indicar cuántas unidades trae el bulto (ej. 20 o 24), el costo del bulto o el total de tu factura en $ / Bs: la app calcula sola el costo por unidad y te sugiere el precio de venta según el % de ganancia.',
      'Usa «+ Categorías» para crear rubros ilimitados (Víveres, Charcutería, Cigarros, Ferretería…) y anota fechas de vencimiento en lotes FIFO para que siempre salga primero lo que vence antes.',
    ],
    example:
      'Llegan 3 bultos de harina de 20 unidades a $18 c/u: anotas 3 bultos × 20 unid., costo $18/bulto y 30% de ganancia; tu stock sube +60 unidades con costo $0,90 y precio sugerido $1,17 al instante.',
    keywords: 'inventario cargar producto nuevo bulto caja compra costo unitario ganancia porcentaje codigo barras fifo vencimiento categoria',
  },
  {
    id: 'admin_micro_retail_full',
    tag: '3. Detal y Cigarros',
    title: '3. Configurar Venta Fraccionada: Un Solo Cigarrillo, Cajetillas y Caramelos',
    targetTab: 'inv',
    targetLabel: 'Configurar en Inventarios',
    summary:
      'Configura artículos que compras por bulto/brazo/cajetilla y vendes desde 1 unidad suelta hasta el bulto entero — incluso sin código de barras.',
    steps: [
      'En Inventarios crea o edita el producto (ej. «Cigarros Consul» o «Chupetas Surtidas») y activa el interruptor «Venta Fraccionada al Detal por Unidad».',
      'Asigna un «Código Corto» fácil de recordar (ej. «CS1», «BM1», «CHU») para encontrarlo en Caja en 1 segundo aunque el cigarrillo o dulce no tenga código de barras.',
      'Configura los niveles en unidades totales: Unidades por Cajetilla/Paquete (ej. 20), Precio 1 Unidad Suelta (ej. $0,25), Precio Cajetilla (ej. $4,50) y, si vendes al mayor, Cajetillas por Brazo (ej. 10) y Precio Brazo/Bulto.',
      'Al vender 1 solo cigarrillo en Caja, la app abre automáticamente una cajetilla sellada (ej. pasa de 5 cajetillas a 4 selladas + 19 sueltas) y te avisa cuando te quede solo la última cajetilla abierta sin selladas.',
    ],
    example:
      'Tienes 2 brazos de Belmont (20 cajetillas = 400 unidades). Un cliente compra 1 cajetilla ($4,50) y otro compra 1 solo cigarro suelto ($0,25): en tu inventario ves exacto «18 cajetillas selladas + 19 sueltas».',
    keywords: 'cigarrillo cigarro suelto un solo detal fraccionada cajetilla brazo bulto caramelo galleta chupeta codigo corto sin codigo',
  },
  {
    id: 'admin_caja_sales',
    tag: '4. Vender en Caja',
    title: '4. Vender en Caja: Peso (Kg), Combos, Pagos Mixtos, Vuelto y Facturas',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Cobra rápido en mostrador con escáner, códigos cortos, balanza por Kg/Bs, combos por horario, pagos combinados e impresión térmica 58/80mm.',
    steps: [
      'En Caja ubica productos escribiendo su nombre, código corto («CS1») o escaneando código de barras. Para queso, jamón o granos («Kg»), digita gramos/kilos o el monto exacto que pide el cliente.',
      'Crea «Combos / Kits» desde el panel de Combos o desde las sugerencias de TORRE IA para vender varios artículos juntos con descuento o precio fijo en un solo toque.',
      'Cobra con 1 método o «+ Pago mixto» (Divisas $, Efectivo Bs, Pago Móvil, Punto, Transferencia), calcula el vuelto exacto en $ y Bs, e imprime en Bluetooth 58/80mm o descarga Factura/Ticket PDF con tus datos fiscales (RIF, control) configurados en Ajustes.',
    ],
    example:
      'Configuras tu RIF en Ajustes, vendes un «Combo Desayuno» + 350g de queso cobrado mitad en $ y mitad en Pago Móvil, e imprimes el ticket en la impresora Bluetooth al momento.',
    keywords: 'vender caja facturar balanza kg combo pago mixto vuelto factura fiscal rif impresora bluetooth 58mm 80mm',
  },
  {
    id: 'admin_purchasing_restock',
    tag: '5. Qué Comprar',
    title: '5. Compras y Reposición Inteligente: Qué Comprar Según Tu Capital',
    targetTab: 'inv',
    targetLabel: 'Ver Inventarios',
    summary:
      'Evita quedarte sin lo que más se vende y no entierres dinero en mercancía lenta usando alertas de stock, cuentas por pagar y Lista de Compra.',
    steps: [
      'En Inventarios filtra los artículos con stock bajo o en su «Última Cajetilla Abierta» para saber qué reponer antes de ir al proveedor o a la capital.',
      'Si tienes cuentas pendientes con proveedores (compras a crédito), regístralas en Ajustes → «Cuentas por Pagar a Proveedores» para controlar abonos y vencimientos.',
      'Si usas TORRE IA en Caja/Inventarios, abre «Lista Compra» o pregúntale «Voy a comprar / ir a la capital, ¿qué llevo?»: calcula cuántos bultos o cajetillas pedir según tu velocidad de venta, lo compara con tu efectivo real en caja y te deja copiar el pedido para WhatsApp.',
    ],
    example:
      'Antes de salir al mayor abres la Lista de Compra: ves que te falta 1 brazo de Consul y 2 bultos de harina, que tu caja cubre $115 y que debes frenar compra en un producto que lleva 25 días sin salir.',
    keywords: 'comprar compra reposicion bulto proveedor viaje capital que hace falta lista de compra cuentas por pagar',
  },
  {
    id: 'admin_fiados',
    tag: '6. Fiados',
    title: '6. Fiados, Clientes Frecuentes, Abonos Exactos y Cobros WhatsApp',
    targetTab: 'fia',
    targetLabel: 'Ir a Fiados',
    summary:
      'Administra créditos a clientes, descuenta mercancía al instante, envía estados de cuenta por WhatsApp y recibe abonos directos a Caja.',
    steps: [
      'En Fiados selecciona o registra al cliente (con teléfono para WhatsApp), agrega los productos fiados y guarda para descontar el inventario de inmediato.',
      'Toca el botón de recibo junto a «Abonar» para enviar su detalle y saldo pendiente por WhatsApp con 1 toque.',
      'Al recibir un pago parcial o completo, toca «Abonar», anota el monto exacto en $ y decide si ingresa a la Caja del turno actual. Solo el Administrador (con Clave Maestra) puede eliminar cuentas.',
    ],
    example:
      'Un cliente acumula $25,00 en fiados y abona $10,00 cada viernes: su saldo se actualiza a $15,00 y los $10,00 quedan registrados en tu cuadre diario.',
    keywords: 'fiados credito clientes abonar cobrar whatsapp saldo deuda',
  },
  {
    id: 'admin_cash_shrinkage_returnables',
    tag: '7. Cierre y Control',
    title: '7. Retiros de Gaveta, Mermas, Envases Retornables y Arqueo Diario',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Mantén cuentas claras registrando salidas de efectivo, productos dañados, envases prestados y el cuadre exacto de cada cierre de turno.',
    steps: [
      'Cada vez que tú o alguien autorizado retire dinero de la caja ($ o Bs) para compras o gastos, regístralo en Caja → «Salida / Retiro» para que el arqueo no arroje faltantes falsos.',
      'En Inventarios usa «Mermas / Pérdidas» cuando se dañe o venza un artículo (descuenta stock y registra la pérdida), y «Envases Retornables» para anotar botellas o cajas prestadas a clientes.',
      'En Caja → «Cuadre de Caja (PDF / Arqueo)» revisa ventas totales, ganancias reales, retiros y el conteo físico de gaveta por turno o cajero.',
    ],
    example:
      'Retiras $50 para pagar un flete y registras 1 refresco roto en Merma: al final del día tu ganancia neta y el efectivo en gaveta cuadran al centavo.',
    keywords: 'retiro salida gaveta merma perdido dañado envase retornable botella arqueo cuadre cierre ganancia',
  },
  {
    id: 'admin_staff_updates_data_fix',
    tag: '8. Equipo y Updates',
    title: '8. Empleados, Respaldos, Actualizaciones Seguras y Corregir Errores',
    targetTab: 'set',
    targetLabel: 'Ir a Ajustes',
    summary:
      'Crea turnos para tu personal, haz respaldos .JSON, actualiza la app paso a paso sin borrar datos y corrige errores con TORRE IA.',
    steps: [
      'En Ajustes crea empleados con rol Cajero o Administrador, turno (Mañana, Tarde, Noche o Completo) y correo Google opcional; descarga respaldos completos con «Descargar .JSON» o «Exportar CSV».',
      'Cuando haya una nueva versión, abre «Novedades / Actualizar» o «Guía de Actualizaciones»: verás qué cambió y podrás actualizar en 3 pasos sin borrar inventario, fiados ni ventas.',
      'En TORRE IA (si está activa en tu cuenta) tienes «Aprende la App» para repasar cualquier módulo y «Corregir Datos» para arreglar con 1 toque stock negativo, precios en $0 o ventas por debajo del costo.',
    ],
    example:
      'Llega una actualización con nuevas funciones: entras a la Guía de Actualización, revisas las novedades, aplicas en 5 segundos y pasas «Corregir Datos» para verificar que todos tus precios estén bien.',
    keywords: 'empleado cajero turno respaldo json csv actualizar actualizacion novedades corregir datos error errores torre ia',
  },
  {
    id: 'admin_payment_support',
    tag: '9. Licencia y Soporte',
    title: '9. Prueba Gratis, Licencia ($20 Promo Todo Incluido) y Soporte',
    targetTab: 'caja',
    targetLabel: 'Ir a Caja',
    summary:
      'Usa tus 7 días de prueba completos, consulta las cuentas de pago dentro de la app, adjunta tu comprobante y aprovecha la oferta de lanzamiento.',
    steps: [
      'Las primeras 10 cuentas activadas reciben la oferta «Todo Incluido» por $20 USD pago único (App completa + Asistente TORRE IA incluido gratis). A partir de la cuenta #11, la App cuesta $20 USD y el asistente TORRE IA +$5 USD adicionales ($25 ambos).',
      'Abre «Soporte» (en el menú superior) o la tarjeta de activación y despliega «Ver Datos para Pagar» para copiar Pago Móvil, Banco Directo o Binance / USDT.',
      'Adjunta la captura de tu pago (imagen o PDF) junto con tu código de cliente (MN-XXXX-XXXX) y envíala en «Mensajes y Pagos» o por WhatsApp: en Nube se activa en vivo y en modo Sin Conexión recibes tu llave FULL / IA5.',
    ],
    example:
      'Si estás entre los primeros 10 negocios en activar ($20 USD Todo Incluido), adjuntas tu capture desde «Soporte» y quedas con la App ilimitada y TORRE IA activos de por vida.',
    keywords: 'licencia pagar $20 $5 promo todo incluido comprobante pago movil binance soporte llave full ia5 activacion',
  },
];

const CREATOR_DEV_LESSONS: GuideLesson[] = [
  {
    id: 'dev_payment_methods',
    tag: 'Cobros',
    title: '1. Configurar Pago Móvil, Banco Directo, Binance y WhatsApp',
    targetTab: 'creator',
    targetLabel: 'Ir a Licencias',
    summary:
      'Publica tus cuentas de cobro y número de WhatsApp una sola vez desde tu panel para que todos los clientes puedan verlos y copiarlos al pagar.',
    steps: [
      'Entra en la pestaña «Licencias → Mis Datos de Pago».',
      'Completa tu número de WhatsApp (con código de país, ej. 584121234567), Pago Móvil, Banco Directo y Binance / USDT.',
      'Guarda los cambios: se actualizan de inmediato en la nube para tus clientes y se copian con 1 clic en tus respuestas rápidas.',
    ],
    example:
      'Cuando un cliente abre «Soporte» o la pantalla de bloqueo al vencer sus 7 días, ve tus datos listos para copiar y tu botón directo de WhatsApp.',
    keywords: 'pago movil binance whatsapp cuentas cobro',
  },
  {
    id: 'dev_messages_attachments',
    tag: 'Mensajes y Rollout',
    title: '2. Bandeja 2 Vías, Promo Primeras 10 Cuentas y Rollout TORRE IA',
    targetTab: 'creator',
    targetLabel: 'Ir a Licencias',
    summary:
      'Recibe capturas, libera licencias con Promo $20 Todo Incluido (primeras 10 cuentas) y gestiona TORRE IA (+$5 USD desde la cuenta #11).',
    steps: [
      'En «Licencias → Mensajes» revisa solicitudes entrantes de licencia o de TORRE IA; amplía o descarga el comprobante adjunto.',
      'Mientras queden cupos de las primeras 10 cuentas, al liberar una licencia el sistema incluye TORRE IA automáticamente por $20 USD total (y en llaves offline te entrega juntas FULL + IA5).',
      'Desde la cuenta #11 en adelante, la App se libera en $20 USD y el asistente TORRE IA se activa aparte por +$5 USD (en Nube o mediante llave IA5-).',
    ],
    example:
      'Tu cliente #4 envía su capture de $20: tocas «Liberar Todo Incluido ($20)» y se activan su App y TORRE IA al instante.',
    keywords: 'mensajes comprobantes torre ia rollout ia5 promo 10 cuentas $20 $5 licencia activar',
  },
  {
    id: 'dev_licenses_recovery',
    tag: 'Licencias y Llaves',
    title: '3. Licencias Nube, Llaves Offline FULL / IA5 y Recuperación 72h',
    targetTab: 'creator',
    targetLabel: 'Ir a Licencias',
    summary:
      'Administra la prueba de 7 días, activación ($20 Todo Incluido primeras 10; $20 + $5 TORRE IA luego), mantenimiento ($1/mes) y códigos 72h.',
    steps: [
      'En «Licencias → Licencias Nube» filtra negocios por Prueba, Activa o Suspendida y revisa alertas de pruebas por vencer.',
      'Para clientes Sin Conexión, pega su código MN-XXXX-XXXX en el generador: en promo (<10 cuentas) obtienes FULL + IA5 juntas; luego #11+ generas FULL ($20) e IA5 ($5) por separado.',
      'Si un cliente pierde su clave y preguntas secretas, genera su Código de Recuperación temporal de 72 horas con su código MN.',
    ],
    example:
      'Un usuario offline dentro de las primeras 10 cuentas te envía su código MN-7A2F-91C4: generas FULL + IA5 juntas por $20 Todo Incluido.',
    keywords: 'licencias nube offline llave full ia5 recuperacion 72h',
  },
  {
    id: 'dev_sold_accounts',
    tag: 'Contabilidad',
    title: '4. Control de Cuentas Vendidas y Reporte CSV',
    targetTab: 'creator',
    targetLabel: 'Ir a Licencias',
    summary:
      'Lleva tu libro contable de licencias ($20 Todo Incluido o $20 App + $5 TORRE IA) y mantenimientos ($1/mes) con exportación directa para Excel.',
    steps: [
      'Cada vez que actives un cliente (Nube u Offline), registra o edita su venta en «Licencias → Cuentas Vendidas» (incluye botones rápidos para Promo $20, App $20, TORRE IA $5 y Ambos $25).',
      'El contador de cupos promocionales (hasta 10 cuentas activas) descuenta solo licencias principales, sin contar mantenimientos de $1 ni add-ons sueltos.',
      'Usa «Exportar CSV» para descargar el respaldo completo de tus ventas y clientes.',
    ],
    example:
      'Ves en tiempo real cuántos cupos de la oferta $20 Todo Incluido quedan disponibles y cuánto llevas recaudado en licencias y complementos.',
    keywords: 'cuentas vendidas csv excel ventas mantenimiento promo 10 cupos',
  },
  {
    id: 'dev_distribution_apk',
    tag: 'Guía y APK',
    title: '5. Enlace Público, Sincronización, Guía de Cliente y .APK (PWABuilder)',
    targetTab: 'creator',
    targetLabel: 'Ir a Licencias',
    summary:
      'Comparte la app actualizada con tus clientes: ya incluye Guía Paso a Paso completa, Guía de Actualizaciones y Tutor integrado para ellos.',
    steps: [
      'Usa las pestañas superiores de esta misma guía («Cliente / Negocio» y «Cajero / Venta») para revisar exactamente cómo aprenden tus clientes desde el primer día (inventario, bultos, 1 solo cigarrillo suelto, pagos mixtos, fiados y compras).',
      'Cada vez que publiques mejoras, los clientes ven la Guía de Actualización paso a paso (con «Qué cambió» y sin pérdida de datos).',
      'Desde «Licencias → Enlace para compartir / instalar» copia tu URL oficial o genera tu .APK Android con pwabuilder.com.',
    ],
    example:
      'Un cliente nuevo instala la app, abre «Guía» antes o después de iniciar turno y aprende solo cómo cargar bultos, vender cigarros sueltos y cuadrar su caja.',
    keywords: 'apk pwabuilder enlace compartir github actualizar guia cliente',
  },
];

const GUIDE_STORAGE_KEY = 'mi_negocio_guide_completed';

function normalizeSearchEs(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  canNavigateTabs: boolean;
  isAdmin: boolean;
  isCreator?: boolean;
  onNavigateTab?: (tab: ActiveTab) => void;
  onOpenUpdateGuide?: () => void;
}

type GuidePerspective = 'creator' | 'admin' | 'cashier';

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  canNavigateTabs,
  isAdmin,
  isCreator = false,
  onNavigateTab,
  onOpenUpdateGuide,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [topicSearch, setTopicSearch] = useState('');
  const [perspective, setPerspective] = useState<GuidePerspective>(() =>
    isCreator ? 'creator' : !canNavigateTabs || isAdmin ? 'admin' : 'cashier'
  );
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(GUIDE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore
    }
  }, [completedIds]);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setTopicSearch('');
    if (isCreator) {
      setPerspective('creator');
    } else if (!canNavigateTabs || isAdmin) {
      setPerspective('admin');
    } else {
      setPerspective('cashier');
    }
  }, [open, isCreator, isAdmin, canNavigateTabs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeLessons: GuideLesson[] = useMemo(() => {
    if (isCreator) {
      if (perspective === 'creator') return CREATOR_DEV_LESSONS;
      if (perspective === 'admin') return ADMIN_OWNER_LESSONS;
      return CLIENT_CASHIER_LESSONS;
    }
    if (!canNavigateTabs || isAdmin) {
      return perspective === 'cashier' ? CLIENT_CASHIER_LESSONS : ADMIN_OWNER_LESSONS;
    }
    return CLIENT_CASHIER_LESSONS;
  }, [isCreator, perspective, canNavigateTabs, isAdmin]);

  const filteredIndexes = useMemo(() => {
    const q = normalizeSearchEs(topicSearch);
    if (!q) return activeLessons.map((_, idx) => idx);
    const terms = q.split(/\s+/).filter(Boolean);
    const matches: number[] = [];
    activeLessons.forEach((l, idx) => {
      const haystack = normalizeSearchEs(
        `${l.tag} ${l.title} ${l.summary} ${l.steps.join(' ')} ${l.example} ${l.keywords || ''}`
      );
      if (terms.every((t) => haystack.includes(t))) {
        matches.push(idx);
      }
    });
    return matches;
  }, [activeLessons, topicSearch]);

  if (!open) return null;

  const canSwitchClientCashier = isCreator || !canNavigateTabs || isAdmin;

  const roleBadgeLabel =
    perspective === 'creator'
      ? 'Vista Desarrollador / Creador'
      : perspective === 'admin'
      ? 'Guía Completa para Negocios y Clientes'
      : 'Guía Rápida para Cajero / Mostrador';

  const safeIdx = Math.min(stepIdx, Math.max(0, activeLessons.length - 1));
  const lesson = activeLessons[safeIdx];
  const completedInTrack = activeLessons.filter((l) => completedIds.includes(l.id)).length;
  const isCompleted = completedIds.includes(lesson.id);

  const toggleLessonDone = (id: string) => {
    setCompletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleCompleteAndNext = () => {
    toggleLessonDone(lesson.id);
    if (safeIdx < activeLessons.length - 1) {
      setStepIdx(safeIdx + 1);
    } else {
      onClose();
    }
  };

  const canPracticeHere =
    canNavigateTabs &&
    Boolean(onNavigateTab) &&
    (lesson.targetTab !== 'set' || isAdmin) &&
    (lesson.targetTab !== 'creator' || isCreator);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Guía Autodidacta Paso a Paso"
    >
      <div
        className="w-full sm:max-w-2xl theme-modal rounded-t-3xl sm:rounded-2xl border shadow-xl p-4 sm:p-6 max-h-[92vh] overflow-y-auto space-y-3.5 min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5 pb-3 border-b border-[var(--border-subtle)] min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                Guía Autodidacta Paso a Paso
              </h3>
              <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] truncate">
                {roleBadgeLabel} · {completedInTrack} de {activeLessons.length} completados
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Perspective Switcher: Creator gets 3 views; Owners & Pre-Login get Negocio vs Cajero */}
        {canSwitchClientCashier && (
          <div
            className={`grid gap-1 p-1 border theme-pill-group rounded-xl ${
              isCreator ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {isCreator && (
              <button
                type="button"
                onClick={() => {
                  setPerspective('creator');
                  setStepIdx(0);
                }}
                className={`min-h-[38px] px-2 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  perspective === 'creator' ? 'theme-pill-active' : 'theme-pill'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Desarrollador</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPerspective('admin');
                setStepIdx(0);
              }}
              className={`min-h-[38px] px-2 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
                perspective === 'admin' ? 'theme-pill-active' : 'theme-pill'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isCreator ? 'Cliente / Negocio' : 'Negocio / Inventario y Compras'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPerspective('cashier');
                setStepIdx(0);
              }}
              className={`min-h-[38px] px-2 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
                perspective === 'cashier' ? 'theme-pill-active' : 'theme-pill'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isCreator ? 'Cajero / Mostrador' : 'Cajero / Ventas'}
              </span>
            </button>
          </div>
        )}

        {/* Quick Topic Search & Jump */}
        <div className="space-y-2 min-w-0">
          <div className="relative flex items-center min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={topicSearch}
              onChange={(e) => {
                const next = e.target.value;
                setTopicSearch(next);
                const q = normalizeSearchEs(next);
                if (q) {
                  const firstMatch = activeLessons.findIndex((l) => {
                    const hay = normalizeSearchEs(
                      `${l.tag} ${l.title} ${l.summary} ${l.steps.join(' ')} ${l.keywords || ''}`
                    );
                    return q.split(/\s+/).every((t) => hay.includes(t));
                  });
                  if (firstMatch >= 0) setStepIdx(firstMatch);
                }
              }}
              placeholder="Buscar tema: ej. cigarrillo, bulto, compra, vuelto, fiado…"
              aria-label="Buscar tema en la guía"
              className="w-full min-w-0 min-h-[40px] pl-8 pr-8 py-1.5 rounded-xl theme-input text-xs"
            />
            {topicSearch && (
              <button
                type="button"
                onClick={() => setTopicSearch('')}
                aria-label="Limpiar búsqueda de guía"
                className="absolute right-2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Step selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
            {filteredIndexes.length === 0 ? (
              <span className="text-[11px] text-[var(--text-muted)] py-1">
                Sin coincidencias para «{topicSearch}». Prueba con «cigarrillo», «bulto», «caja» o «fiado».
              </span>
            ) : (
              filteredIndexes.map((idx) => {
                const item = activeLessons[idx];
                const done = completedIds.includes(item.id);
                const active = idx === safeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                      active
                        ? 'theme-pill-active border-[var(--accent-primary)]'
                        : done
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30'
                        : 'theme-btn-outline'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{item.tag}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Lesson body */}
        <div className="space-y-3 min-w-0">
          <div className="min-w-0">
            <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
              {lesson.title}
            </h4>
            <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {lesson.summary}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--bg-card-muted)] border border-[var(--border-subtle)] p-3.5 space-y-2 min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)]">Cómo hacerlo paso a paso:</p>
            <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
              {lesson.steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2 min-w-0">
                  <span className="font-mono-num font-bold text-[var(--accent-text)] shrink-0">
                    {i + 1}.
                  </span>
                  <span className="min-w-0 break-words">{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-[var(--bg-selected)] border border-[var(--border-selected)]/40 p-3.5 text-xs text-[var(--text-primary)] leading-relaxed">
            <strong>Ejemplo real en mostrador:</strong> {lesson.example}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setStepIdx(Math.max(0, safeIdx - 1))}
              className="inline-flex items-center gap-1 min-h-[42px] px-3 py-2 rounded-xl border theme-btn-outline text-xs font-semibold disabled:opacity-40 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Anterior
            </button>

            {canPracticeHere && onNavigateTab && (
              <button
                type="button"
                onClick={() => {
                  toggleLessonDone(lesson.id);
                  onNavigateTab(lesson.targetTab);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-selected)]/40 bg-[var(--bg-selected)] text-[var(--accent-text)] text-xs font-semibold hover:opacity-90 transition-colors"
              >
                <Compass className="w-3.5 h-3.5" />
                {lesson.targetLabel}
              </button>
            )}

            {onOpenUpdateGuide && lesson.id === 'admin_staff_updates_data_fix' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpdateGuide();
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border theme-btn-outline text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Guía de Actualización</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCompleteAndNext}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl theme-btn-primary text-xs font-semibold transition-colors"
          >
            <span>
              {safeIdx < activeLessons.length - 1
                ? isCompleted
                  ? 'Siguiente paso'
                  : 'Listo, siguiente'
                : 'Finalizar guía'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
