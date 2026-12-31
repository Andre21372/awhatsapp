'use strict';

// Choose the first supported system language; English is the fallback.
// GLib on Linux may provide locales such as nl_NL.UTF-8.
const translations = {
  de: ['Mit System starten','Minimiert starten','In den Infobereich schließen','Neu laden','Anmeldesitzung löschen…','Beenden','Bearbeiten','Ansicht','⚙ Einstellungen','Berechtigungen','Mikrofon erlauben','Kamera erlauben','WhatsApp neu laden','Benachrichtigungen','Desktop-Benachrichtigung testen','Taskleistenzähler testen (10 Sekunden)','Zusätzliche Benachrichtigungen für ungelesene Chats','Hilfe','WhatsApp-Hilfe','Info zu AWhatsapp','AWhatsapp öffnen','Einstellungen','AWhatsapp beenden','Entwickler','Version','Inoffizielle Linux-App für WhatsApp Web. Nicht mit WhatsApp oder Meta verbunden.','Abbrechen','Erlauben','Aktivieren'],
  fr: ['Démarrer avec le système','Démarrer en mode réduit','Fermer dans la zone de notification','Recharger','Effacer la session…','Quitter','Édition','Affichage','⚙ Paramètres','Autorisations','Autoriser le microphone','Autoriser la caméra','Recharger WhatsApp','Notifications','Tester une notification','Tester le compteur (10 secondes)','Notifications supplémentaires pour les discussions non lues','Aide','Centre d’aide WhatsApp','À propos d’AWhatsapp','Ouvrir AWhatsapp','Paramètres','Quitter AWhatsapp','Développeur','Version','Application Linux non officielle pour WhatsApp Web. Sans affiliation avec WhatsApp ou Meta.','Annuler','Autoriser','Activer'],
  es: ['Iniciar con el sistema','Iniciar minimizado','Cerrar a la bandeja del sistema','Recargar','Borrar sesión…','Salir','Editar','Vista','⚙ Configuración','Permisos','Permitir micrófono','Permitir cámara','Recargar WhatsApp','Notificaciones','Probar notificación de escritorio','Probar contador (10 segundos)','Notificaciones adicionales de chats sin leer','Ayuda','Centro de ayuda de WhatsApp','Acerca de AWhatsapp','Abrir AWhatsapp','Configuración','Salir de AWhatsapp','Desarrollador','Versión','Aplicación Linux no oficial para WhatsApp Web. Sin afiliación con WhatsApp ni Meta.','Cancelar','Permitir','Activar'],
  it: ['Avvia con il sistema','Avvia ridotto a icona','Chiudi nell’area di notifica','Ricarica','Cancella sessione…','Esci','Modifica','Visualizza','⚙ Impostazioni','Autorizzazioni','Consenti microfono','Consenti fotocamera','Ricarica WhatsApp','Notifiche','Prova notifica desktop','Prova contatore (10 secondi)','Notifiche aggiuntive per chat non lette','Aiuto','Centro assistenza WhatsApp','Informazioni su AWhatsapp','Apri AWhatsapp','Impostazioni','Esci da AWhatsapp','Sviluppatore','Versione','App Linux non ufficiale per WhatsApp Web. Non affiliata a WhatsApp o Meta.','Annulla','Consenti','Attiva'],
  pt: ['Iniciar com o sistema','Iniciar minimizado','Fechar para a bandeja do sistema','Recarregar','Limpar sessão…','Sair','Editar','Visualizar','⚙ Configurações','Permissões','Permitir microfone','Permitir câmera','Recarregar WhatsApp','Notificações','Testar notificação do sistema','Testar contador (10 segundos)','Notificações adicionais de conversas não lidas','Ajuda','Central de ajuda do WhatsApp','Sobre AWhatsapp','Abrir AWhatsapp','Configurações','Sair do AWhatsapp','Desenvolvedor','Versão','Aplicativo Linux não oficial para WhatsApp Web. Sem afiliação com WhatsApp ou Meta.','Cancelar','Permitir','Ativar']
};
const extra = {
  de:['Einstellungen öffnen…','Nicht stören','Downloads','Auf Updates prüfen','Sperren','Zoom zurücksetzen','Vergrößern','Verkleinern','ungelesene Chats','Zum Wörterbuch hinzufügen','AWhatsapp anzeigen','AWhatsapp ausblenden'],
  fr:['Ouvrir les paramètres…','Ne pas déranger','Téléchargements','Rechercher des mises à jour','Verrouiller','Réinitialiser le zoom','Zoom avant','Zoom arrière','discussions non lues','Ajouter au dictionnaire','Afficher AWhatsapp','Masquer AWhatsapp'],
  es:['Abrir configuración…','No molestar','Descargas','Buscar actualizaciones','Bloquear','Restablecer zoom','Acercar','Alejar','chats sin leer','Añadir al diccionario','Mostrar AWhatsapp','Ocultar AWhatsapp'],
  it:['Apri impostazioni…','Non disturbare','Download','Controlla aggiornamenti','Blocca','Ripristina zoom','Ingrandisci','Riduci','chat non lette','Aggiungi al dizionario','Mostra AWhatsapp','Nascondi AWhatsapp'],
  pt:['Abrir configurações…','Não perturbe','Downloads','Verificar atualizações','Bloquear','Redefinir zoom','Ampliar','Reduzir','conversas não lidas','Adicionar ao dicionário','Mostrar AWhatsapp','Ocultar AWhatsapp']
};
for(const [lang,values] of Object.entries(extra))translations[lang].push(...values);
const keys = [
  'Start on system startup','Start minimized','Close to system tray','Reload','Clear login session…','Quit','Edit','View','⚙ Settings','Permissions','Allow microphone','Allow camera','Reload WhatsApp','Notifications','Test desktop notification','Test taskbar badge (10 seconds)','Extra notifications for unread chats','Help','WhatsApp Help Center','About AWhatsapp','Open AWhatsapp','Settings','Quit AWhatsapp','Developer','Version','Unofficial Linux app for WhatsApp Web. Not affiliated with WhatsApp or Meta.','Cancel','Allow','Enable','Open settings…','Do not disturb','Downloads','Check for updates','Lock','Reset zoom','Zoom in','Zoom out','unread chats','Add to dictionary','Show AWhatsapp','Hide AWhatsapp'
];
function languageFor(preferred = [], fallback = 'en') {
  for (const locale of [...preferred, fallback]) {
    const code = String(locale).toLowerCase().split(/[-_.@]/)[0];
    if (code === 'nl' || code === 'en' || Object.hasOwn(translations, code)) return code;
  }
  return 'en';
}
function translator(language) {
  const values = translations[language];
  return (nl, en) => language === 'nl' ? nl : values?.[keys.indexOf(en)] || en;
}

module.exports = { languageFor, translator, keys, translations };
