import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const persistencia = require(path.resolve(import.meta.dirname, "..", "..", "dayvet", "persistencia.js"));
const regras = require(path.resolve(import.meta.dirname, "..", "..", "dayvet", "regras.js"));

function clienteComDados(tabelas) {
    const consultadas = [];
    return {
        consultadas,
        from(tabela) {
            return {
                select() { return this; },
                order() { return this; },
                async range(inicio, fim) {
                    consultadas.push(tabela);
                    return { data: (tabelas[tabela] || []).slice(inicio, fim + 1), error: null };
                }
            };
        }
    };
}

const dados = {
    tutores: [{ cpf: "111.111.111-11", nome: "Tutor", telefone: "11999990000" }],
    pets: [{ id: "p1", tutor_cpf: "111.111.111-11", nome: "Pet", especie: "Canino", raca: "SRD", sexo: "Macho" }],
    agendamentos: [{ id: "a1", tutor_cpf: "111.111.111-11", pet_id: "p1", vet_id: "v1", servico: "Consulta", data: "2026-11-24", hora: "10:30:00", valor: "120.00", status: "confirmado" }],
    raca_tipos: [{ id: 1, especie: "Canino", nome: "SRD" }],
    configuracoes_clinica: [{ hora_abertura: "08:00:00", hora_fechamento: "18:00:00", modo_restricao: "comercial", funcionamento_fds: "sabado" }],
    historico_clinico: [{ id: "h1", tutor_cpf: "111.111.111-11", pet_id: "p1", tipo: "receita", data: "2026-11-24", detalhe: "Orientação" }],
    vacina_tipos: [{ id: 1, nome: "Antirrábica" }],
    documentos: [{ id: "d1", tutor_cpf: "111.111.111-11", pet_id: "p1", nome: "exame.pdf", mime_type: "application/pdf", tamanho_bytes: 1024, created_at: "2026-11-24T10:00:00Z", storage_path: "pasta/exame.pdf" }],
    usuarios: [{ id: "u1", usuario: "admin", nome: "Admin", cpf: "222.222.222-22", email: "admin@example.test", role: "admin", active: true }]
};

const funcionarioClient = clienteComDados(dados);
const funcionario = await persistencia.carregarDados(funcionarioClient, "funcionario");
assert.deepEqual(funcionarioClient.consultadas.sort(), [
    "agendamentos", "configuracoes_clinica", "pets", "raca_tipos", "tutores"
]);
assert.equal(funcionario.historico.length, 0);
assert.equal(funcionario.usuarios.length, 0);
assert.equal(funcionario.configuracao.horaAbertura, "08:00");
assert.equal(funcionario.agendamentos[0].hora, "10:30");

const adminClient = clienteComDados(dados);
const admin = await persistencia.carregarDados(adminClient, "admin");
assert.deepEqual(adminClient.consultadas.sort(), [
    "agendamentos", "configuracoes_clinica", "documentos", "historico_clinico",
    "pets", "raca_tipos", "tutores", "usuarios", "vacina_tipos"
]);
assert.equal(admin.historico[0].detalhe, "Orientação");
assert.equal(admin.documentos[0].storagePath, "pasta/exame.pdf");
assert.equal(admin.usuarios[0].role, "admin");

console.log("Persistência (modo real): 9 verificações OK.");

// --- Testes do Modo Demonstração (localStorage simulado) ---
function criarStorageTeste() {
    const mapa = new Map();
    return {
        getItem: k => (mapa.has(k) ? mapa.get(k) : null),
        setItem: (k, v) => mapa.set(k, String(v)),
        removeItem: k => mapa.delete(k)
    };
}

const seed = persistencia.gerarSeedDemo(new Date(2026, 11, 9, 10, 0, 0));
assert.equal(seed.tutores.length, 6);
assert.equal(seed.pets.length, 9);
assert.ok(seed.agendamentos.some(a => a.data === "2026-12-09"), "seed contém agendamentos para hoje");
assert.ok(seed.agendamentos.some(a => a.data === "2026-12-10"), "seed contém agendamentos para amanhã");
assert.ok(seed.agendamentos.some(a => a.data.startsWith("2026-11-")), "seed contém histórico do mês anterior");
assert.ok(seed.tutores.some(t => t.arquivado === true), "seed contém tutor arquivado");
assert.ok(regras.tutoresSelecionaveis(seed.tutores).length === 5, "5 tutores ativos no seed");

const storageDemo = criarStorageTeste();
const clienteDemo = persistencia.criarClienteDemo({ storage: storageDemo });

// Auth + resolver_login
const resLogin = await clienteDemo.rpc("resolver_login", { p_identificador: "222.222.222-22" });
assert.equal(resLogin.data, "lais.vet@dayvet.com");
const authVet = await clienteDemo.auth.signInWithPassword({ email: resLogin.data, password: "Veterin@ria" });
assert.equal(authVet.error, null);
assert.equal(authVet.data.user.id, "u2");

// Carregamento respeitando RBAC
const demoFunc = await persistencia.carregarDados(clienteDemo, "funcionario");
assert.equal(demoFunc.historico.length, 0);
assert.equal(demoFunc.usuarios.length, 0);
assert.ok(demoFunc.tutores.length === 6);

const demoVet = await persistencia.carregarDados(clienteDemo, "veterinario");
assert.ok(demoVet.historico.length >= 4);
assert.ok(demoVet.vacinas.length >= 7);
assert.equal(demoVet.usuarios.length, 0);

const demoAdmin = await persistencia.carregarDados(clienteDemo, "admin");
assert.ok(demoAdmin.usuarios.length >= 4);
assert.ok(demoAdmin.documentos.length >= 3);

// CRUD + persistência entre instâncias + cascata de CPF
const novoTutor = await clienteDemo.from("tutores").insert(
    persistencia.paraTutor({
        cpf: "999.888.777-14",
        nome: "Tutor Demo Teste",
        tel: "(11) 99999-0000",
        email: "demo@teste.local",
        endereco: "Rua Demo, 10",
        arquivado: false
    }, "u1")
).select("*").single();
assert.equal(novoTutor.error, null);

const novoPet = await clienteDemo.from("pets").insert(
    persistencia.paraPet({
        tutorCpf: "999.888.777-14",
        nome: "Rex Demo",
        especie: "Canino",
        raca: "SRD",
        sexo: "Macho",
        peso: 14.5
    }, "u1")
).select("*").single();
assert.equal(novoPet.error, null);

const edicaoTutor = await clienteDemo.from("tutores")
    .update(persistencia.paraTutor({
        cpf: "987.654.321-00",
        nome: "Tutor Demo Editado",
        tel: "(11) 98888-1111",
        arquivado: false
    }))
    .eq("cpf", "999.888.777-14").select("*").single();
assert.equal(edicaoTutor.error, null);

// Nova instância lendo o mesmo storage preserva alterações e cascata
const clienteDemoReload = persistencia.criarClienteDemo({ storage: storageDemo });
const aposReload = await persistencia.carregarDados(clienteDemoReload, "admin");
assert.ok(aposReload.tutores.some(t => t.cpf === "987.654.321-00" && t.nome === "Tutor Demo Editado"));
assert.ok(aposReload.pets.some(p => p.nome === "Rex Demo" && p.tutorCpf === "987.654.321-00"));

// Simulação de upload e URL assinada + remoção
const storageApi = clienteDemoReload.storage.from("dayvet-documentos");
const up = await storageApi.upload("pet-1/exame-demo.pdf", { name: "exame-demo.pdf", type: "application/pdf", size: 2048 });
assert.equal(up.error, null);
const signed = await storageApi.createSignedUrl("pet-1/exame-demo.pdf");
assert.ok(signed.data.signedUrl);
const rem = await storageApi.remove(["pet-1/exame-demo.pdf"]);
assert.equal(rem.error, null);

// Simulação de criação de usuário local
const criarUser = await clienteDemoReload.functions.invoke("admin-criar-usuario", {
    body: {
        nome: "Marina Recepção",
        cpf: "111.444.777-35",
        email: "marina@dayvet.demo",
        role: "funcionario"
    }
});
assert.equal(criarUser.error, null);
assert.equal(criarUser.data.usuario.must_change, true);
assert.ok(criarUser.data.senha_temporaria.length >= 8);

// Reset restaura seed inicial
persistencia.resetarDadosDemo(storageDemo);
const aposReset = await persistencia.carregarDados(persistencia.criarClienteDemo({ storage: storageDemo }), "admin");
assert.equal(aposReset.tutores.length, 6);
assert.ok(!aposReset.tutores.some(t => t.cpf === "987.654.321-00"));

console.log("Persistência (modo demo): 18 verificações OK.");
