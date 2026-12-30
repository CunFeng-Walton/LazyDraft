interface Window { dataLayer: IArguments[] }
declare var dataLayer: IArguments[];
window.dataLayer = window.dataLayer || [];
function gtag(..._args: unknown[]) { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'UA-43339302-6');
