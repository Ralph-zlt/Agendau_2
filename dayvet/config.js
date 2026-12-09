// ==========================================================
// CONFIGURAÇÃO PÚBLICA — DayVet-Gestão
// O QUE: URL do projeto Supabase, chave `anon` (publishable) e
//        modo de dados padrão (`demo` para portfólio/Pages ou `real`).
// PORQUÊ: permite alternar entre o modo demonstração offline
//         (localStorage, sem backend ativo) e o modo Supabase real
//         via configuração ou parâmetro `?modo=real` / `?modo=demo`.
// SEGREDO: a chave `service_role` NUNCA entra aqui nem no repositório.
// ==========================================================
window.DAYVET_CONFIG = {
    modoDados: "demo",
    supabaseUrl: "https://dkdvhstjnverofgzwzne.supabase.co",
    supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRrZHZoc3RqbnZlcm9mZ3p3em5lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1MDk0MjMsImV4cCI6MjExMDA4NTQyM30.JkXask5LJbk34BZKp0WVm9eGQLjmiKhFkAylnuk2vAs",
    projeto: "agendau-2",
    regiao: "sa-east-1",
    ambiente: "demo",
    fase: "Portfólio — modo demonstração localStorage + compatibilidade Supabase real"
};
