// Adaptadores de dados (Supabase real + modo demonstração em localStorage) para o contrato da interface.
(function (raiz, criarApi) {
    const api = criarApi();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (raiz) raiz.DayVetPersistencia = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const LIMITE_PAGINA = 1000;
    const CHAVE_STORAGE_DEMO = 'dayvet-demo-db-v1';

    async function consultarTodos(cliente, tabela, ordenacao) {
        const linhas = [];
        let inicio = 0;
        while (true) {
            let consulta = cliente.from(tabela).select('*');
            (Array.isArray(ordenacao) ? ordenacao : [ordenacao]).forEach(coluna => {
                consulta = consulta.order(coluna, { ascending: true });
            });
            const { data, error } = await consulta.range(inicio, inicio + LIMITE_PAGINA - 1);
            if (error) throw new Error(`Falha ao carregar ${tabela}: ${error.message}`);
            if (!Array.isArray(data)) throw new Error(`Resposta inválida ao carregar ${tabela}.`);
            linhas.push(...data);
            if (data.length < LIMITE_PAGINA) return linhas;
            inicio += data.length;
        }
    }

    function mapearTutor(linha) {
        return {
            cpf: linha.cpf,
            nome: linha.nome,
            tel: linha.telefone,
            email: linha.email || '',
            endereco: linha.endereco || '',
            arquivado: Boolean(linha.arquivado)
        };
    }

    function mapearPet(linha) {
        return {
            id: linha.id,
            tutorCpf: linha.tutor_cpf,
            nome: linha.nome,
            especie: linha.especie,
            raca: linha.raca,
            sexo: linha.sexo,
            peso: linha.peso_kg == null ? '' : Number(linha.peso_kg),
            comportamento: linha.comportamento || '',
            alergias: linha.alergias || ''
        };
    }

    function mapearAgendamento(linha) {
        return {
            id: linha.id,
            tutorCpf: linha.tutor_cpf,
            petId: linha.pet_id || '',
            vetId: linha.vet_id,
            servico: linha.servico,
            vacinaTipo: linha.vacina_tipo || '',
            data: linha.data,
            hora: String(linha.hora || '').slice(0, 5),
            valor: Number(linha.valor),
            status: linha.status,
            infoComplementar: linha.info_complementar || ''
        };
    }

    function mapearHistorico(linha) {
        return {
            id: linha.id,
            tutorCpf: linha.tutor_cpf,
            petId: linha.pet_id,
            veterinarioId: linha.veterinario_id || '',
            crmv: linha.crmv || '',
            tipo: linha.tipo,
            vacinaTipo: linha.vacina_tipo || '',
            data: linha.data,
            detalhe: linha.detalhe
        };
    }

    function mapearDocumento(linha) {
        return {
            id: linha.id,
            tutorCpf: linha.tutor_cpf,
            petId: linha.pet_id,
            nome: linha.nome,
            tipo: linha.mime_type,
            tamanhoKb: Math.max(1, Math.round(Number(linha.tamanho_bytes) / 1024)),
            data: String(linha.created_at || '').slice(0, 10),
            storagePath: linha.storage_path
        };
    }

    function mapearUsuario(linha) {
        return {
            id: linha.id,
            usuario: linha.usuario || '',
            nome: linha.nome,
            cpf: linha.cpf,
            email: linha.email,
            role: linha.role,
            crm: linha.crm || '',
            crmValidade: linha.crm_validade || '',
            mustChange: Boolean(linha.must_change),
            active: Boolean(linha.active) && !linha.deleted_at,
            deletedAt: linha.deleted_at || null
        };
    }

    function mapearTipoVacina(linha) {
        return { id: String(linha.id), nome: linha.nome };
    }

    function mapearTipoRaca(linha) {
        return { id: String(linha.id), especie: linha.especie, nome: linha.nome };
    }

    function mapearConfiguracao(linha) {
        return {
            horaAbertura: String(linha.hora_abertura).slice(0, 5),
            horaFechamento: String(linha.hora_fechamento).slice(0, 5),
            modoRestricao: linha.modo_restricao,
            funcionamentoFds: linha.funcionamento_fds
        };
    }

    async function carregarDados(cliente, role) {
        const clinico = role === 'admin' || role === 'veterinario';
        const leituras = [
            consultarTodos(cliente, 'tutores', 'cpf'),
            consultarTodos(cliente, 'pets', 'id'),
            consultarTodos(cliente, 'agendamentos', 'id'),
            consultarTodos(cliente, 'raca_tipos', ['especie', 'nome']),
            consultarTodos(cliente, 'configuracoes_clinica', 'id')
        ];
        if (clinico) leituras.push(
            consultarTodos(cliente, 'historico_clinico', 'id'),
            consultarTodos(cliente, 'vacina_tipos', 'nome'),
            consultarTodos(cliente, 'documentos', 'id')
        );
        if (role === 'admin') leituras.push(consultarTodos(cliente, 'usuarios', 'nome'));

        const [tutores, pets, agendamentos, racas, configuracoes, historico = [], vacinas = [], documentos = [], usuarios = []] =
            await Promise.all(leituras);

        if (!configuracoes.length) throw new Error('Configuração da clínica não cadastrada.');
        return {
            tutores: tutores.map(mapearTutor),
            pets: pets.map(mapearPet),
            agendamentos: agendamentos.map(mapearAgendamento),
            racas: racas.map(mapearTipoRaca),
            configuracao: mapearConfiguracao(configuracoes[0]),
            historico: historico.map(mapearHistorico),
            vacinas: vacinas.map(mapearTipoVacina),
            documentos: documentos.map(mapearDocumento),
            usuarios: usuarios.map(mapearUsuario)
        };
    }

    function paraTutor(tutor, criadoPor) {
        const linha = {
            cpf: tutor.cpf,
            nome: tutor.nome,
            telefone: tutor.tel,
            email: tutor.email || null,
            endereco: tutor.endereco || null,
            arquivado: Boolean(tutor.arquivado)
        };
        if (criadoPor) linha.criado_por = criadoPor;
        return linha;
    }

    function paraPet(pet, criadoPor) {
        const linha = {
            tutor_cpf: pet.tutorCpf,
            nome: pet.nome,
            especie: pet.especie,
            raca: pet.raca,
            sexo: pet.sexo,
            peso_kg: pet.peso === '' ? null : pet.peso,
            comportamento: pet.comportamento || null,
            alergias: pet.alergias || null
        };
        if (criadoPor) linha.criado_por = criadoPor;
        return linha;
    }

    function paraAgendamento(agendamento, criadoPor) {
        const linha = {
            tutor_cpf: agendamento.tutorCpf,
            pet_id: agendamento.petId || null,
            vet_id: agendamento.vetId || criadoPor,
            servico: agendamento.servico,
            vacina_tipo: agendamento.vacinaTipo || null,
            data: agendamento.data,
            hora: agendamento.hora,
            valor: agendamento.valor,
            status: agendamento.status,
            info_complementar: agendamento.infoComplementar || null
        };
        if (criadoPor) linha.criado_por = criadoPor;
        return linha;
    }

    function paraHistorico(registro, usuario) {
        return {
            tutor_cpf: registro.tutorCpf,
            pet_id: registro.petId,
            tipo: registro.tipo,
            veterinario_id: usuario.id,
            crmv: usuario.crm || null,
            vacina_tipo: registro.vacinaTipo || null,
            data: registro.data,
            detalhe: registro.detalhe,
            criado_por: usuario.id
        };
    }

    // ==========================================================
    // MODO DEMO OFFLINE (localStorage) — Portfólio & GitHub Pages
    // ==========================================================

    function formatarDataLocalISO(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        const dia = String(data.getDate()).padStart(2, '0');
        return `${ano}-${mes}-${dia}`;
    }

    function deslocarDataISO(dataBase, dias) {
        const d = new Date(dataBase.getFullYear(), dataBase.getMonth(), dataBase.getDate() + dias);
        return formatarDataLocalISO(d);
    }

    function dataMesAnteriorISO(dataBase, diaDesejado) {
        const ultimoDiaMesAnterior = new Date(dataBase.getFullYear(), dataBase.getMonth(), 0).getDate();
        const d = new Date(dataBase.getFullYear(), dataBase.getMonth() - 1, Math.min(diaDesejado, ultimoDiaMesAnterior));
        return formatarDataLocalISO(d);
    }

    function gerarSeedDemo(dataBase = new Date()) {
        const hoje = deslocarDataISO(dataBase, 0);
        const amanha = deslocarDataISO(dataBase, 1);
        const mais2 = deslocarDataISO(dataBase, 2);
        const mais3 = deslocarDataISO(dataBase, 3);
        const menos1 = deslocarDataISO(dataBase, -1);
        const menos2 = deslocarDataISO(dataBase, -2);
        const menos4 = deslocarDataISO(dataBase, -4);
        const menos6 = deslocarDataISO(dataBase, -6);
        const mesAnt1 = dataMesAnteriorISO(dataBase, 12);
        const mesAnt2 = dataMesAnteriorISO(dataBase, 20);

        const usuarios = [
            {
                id: 'u1',
                usuario: 'raphael_dias',
                nome: 'Raphael Dias',
                cpf: '111.111.111-11',
                email: 'raphael.dias@dayvet.com',
                role: 'admin',
                crm: null,
                crm_validade: null,
                must_change: false,
                active: true,
                deleted_at: null
            },
            {
                id: 'u2',
                usuario: 'lais_vet',
                nome: 'Dra. Laís',
                cpf: '222.222.222-22',
                email: 'lais.vet@dayvet.com',
                role: 'veterinario',
                crm: 'CRMV-SP 00000',
                crm_validade: '2029-12-31',
                must_change: false,
                active: true,
                deleted_at: null
            },
            {
                id: 'u3',
                usuario: 'douglas_funcionario',
                nome: 'Douglas',
                cpf: '333.333.333-33',
                email: 'douglas.funcionario@dayvet.com',
                role: 'funcionario',
                crm: null,
                crm_validade: null,
                must_change: false,
                active: true,
                deleted_at: null
            },
            {
                id: 'u4',
                usuario: 'bruno_vet',
                nome: 'Dr. Bruno Azevedo',
                cpf: '444.444.444-44',
                email: 'bruno.vet@dayvet.com',
                role: 'veterinario',
                crm: 'CRMV-SP 48210',
                crm_validade: '2029-06-30',
                must_change: false,
                active: true,
                deleted_at: null
            }
        ];

        const tutores = [
            {
                cpf: '529.982.247-25',
                nome: 'Mariana Costa',
                telefone: '(11) 98765-4321',
                email: 'mariana.costa@email.demo',
                endereco: 'Rua das Acácias, 240 — Vila Mariana, São Paulo/SP',
                arquivado: false
            },
            {
                cpf: '153.509.460-56',
                nome: 'Carlos Eduardo Lima',
                telefone: '(11) 99123-8840',
                email: 'carlos.lima@email.demo',
                endereco: 'Av. Paulista, 1480, Apto 72 — Bela Vista, São Paulo/SP',
                arquivado: false
            },
            {
                cpf: '384.291.750-32',
                nome: 'Fernanda Oliveira',
                telefone: '(11) 97410-2299',
                email: 'fernanda.oliveira@email.demo',
                endereco: 'Rua Harmonia, 512 — Pinheiros, São Paulo/SP',
                arquivado: false
            },
            {
                cpf: '619.472.830-22',
                nome: 'Roberto Almeida',
                telefone: '(11) 96320-1155',
                email: 'roberto.almeida@email.demo',
                endereco: 'Alameda Santos, 890 — Jardim Paulista, São Paulo/SP',
                arquivado: false
            },
            {
                cpf: '742.851.960-85',
                nome: 'Juliana Martins',
                telefone: '(11) 98214-7703',
                email: 'juliana.martins@email.demo',
                endereco: 'Rua Vergueiro, 3100 — Vila Mariana, São Paulo/SP',
                arquivado: false
            },
            {
                cpf: '836.194.250-51',
                nome: 'Patrícia Nogueira',
                telefone: '(11) 99540-6612',
                email: 'patricia.nogueira@email.demo',
                endereco: 'Rua Augusta, 1920 — Cerqueira César, São Paulo/SP',
                arquivado: true
            }
        ];

        const pets = [
            {
                id: 'pet-1',
                tutor_cpf: '529.982.247-25',
                nome: 'Thor',
                especie: 'Canino',
                raca: 'Golden Retriever',
                sexo: 'Macho',
                peso_kg: 31.4,
                comportamento: 'Dócil e sociável, aceita bem manipulação clínica',
                alergias: 'Dipirona'
            },
            {
                id: 'pet-2',
                tutor_cpf: '529.982.247-25',
                nome: 'Luna',
                especie: 'Felino',
                raca: 'Siamês',
                sexo: 'Fêmea',
                peso_kg: 3.8,
                comportamento: 'Tímida no consultório, prefere contenção suave',
                alergias: 'Nenhuma conhecida'
            },
            {
                id: 'pet-3',
                tutor_cpf: '153.509.460-56',
                nome: 'Bob',
                especie: 'Canino',
                raca: 'Bulldog Francês',
                sexo: 'Macho',
                peso_kg: 12.2,
                comportamento: 'Agitado, sensível ao calor',
                alergias: 'Proteína de frango'
            },
            {
                id: 'pet-4',
                tutor_cpf: '153.509.460-56',
                nome: 'Mia',
                especie: 'Felino',
                raca: 'Persa',
                sexo: 'Fêmea',
                peso_kg: 4.1,
                comportamento: 'Calma, acostumada a escovação',
                alergias: 'Nenhuma conhecida'
            },
            {
                id: 'pet-5',
                tutor_cpf: '384.291.750-32',
                nome: 'Max',
                especie: 'Canino',
                raca: 'Border Collie',
                sexo: 'Macho',
                peso_kg: 21.6,
                comportamento: 'Muito ativo e atento a comandos',
                alergias: 'Picada de pulga (DAPP)'
            },
            {
                id: 'pet-6',
                tutor_cpf: '384.291.750-32',
                nome: 'Mel',
                especie: 'Canino',
                raca: 'Shih-Tzu',
                sexo: 'Fêmea',
                peso_kg: 6.4,
                comportamento: 'Mansa, tranquila durante banho e tosa',
                alergias: 'Shampoo com fragrância intensa'
            },
            {
                id: 'pet-7',
                tutor_cpf: '619.472.830-22',
                nome: 'Bento',
                especie: 'Canino',
                raca: 'SRD',
                sexo: 'Macho',
                peso_kg: 15.8,
                comportamento: 'Curioso, reage bem com petiscos',
                alergias: 'Nenhuma conhecida'
            },
            {
                id: 'pet-8',
                tutor_cpf: '742.851.960-85',
                nome: 'Nina',
                especie: 'Felino',
                raca: 'SRD',
                sexo: 'Fêmea',
                peso_kg: 3.5,
                comportamento: 'Calma, vacinação anual em dia',
                alergias: 'Nenhuma conhecida'
            },
            {
                id: 'pet-9',
                tutor_cpf: '742.851.960-85',
                nome: 'Pipoca',
                especie: 'Canino',
                raca: 'Poodle',
                sexo: 'Fêmea',
                peso_kg: 5.2,
                comportamento: 'Sociável, leve sensibilidade auricular',
                alergias: 'Nenhuma conhecida'
            }
        ];

        const agendamentos = [
            {
                id: 'ag-1',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-1',
                vet_id: 'u2',
                servico: 'Consulta Clínica Geral',
                vacina_tipo: null,
                data: hoje,
                hora: '09:00:00',
                valor: 180.00,
                status: 'confirmado',
                info_complementar: 'Check-up semestral e avaliação articular'
            },
            {
                id: 'ag-2',
                tutor_cpf: '153.509.460-56',
                pet_id: 'pet-3',
                vet_id: 'u2',
                servico: 'Vacinação',
                vacina_tipo: 'V10 (Polivalente Canina)',
                data: hoje,
                hora: '10:30:00',
                valor: 135.00,
                status: 'confirmado',
                info_complementar: 'Reforço anual'
            },
            {
                id: 'ag-3',
                tutor_cpf: '384.291.750-32',
                pet_id: 'pet-6',
                vet_id: 'u2',
                servico: 'Banho & Tosa Higiênica',
                vacina_tipo: null,
                data: hoje,
                hora: '14:00:00',
                valor: 95.00,
                status: 'pendente',
                info_complementar: 'Usar shampoo hipoalergênico'
            },
            {
                id: 'ag-4',
                tutor_cpf: '619.472.830-22',
                pet_id: 'pet-7',
                vet_id: 'u2',
                servico: 'Consulta Dermatológica',
                vacina_tipo: null,
                data: hoje,
                hora: '16:00:00',
                valor: 210.00,
                status: 'confirmado',
                info_complementar: 'Avaliação de prurido sazonal'
            },
            {
                id: 'ag-5',
                tutor_cpf: '742.851.960-85',
                pet_id: 'pet-8',
                vet_id: 'u2',
                servico: 'Vacinação',
                vacina_tipo: 'Antirrábica',
                data: hoje,
                hora: '17:30:00',
                valor: 90.00,
                status: 'pendente',
                info_complementar: 'Dose anual'
            },
            {
                id: 'ag-6',
                tutor_cpf: '384.291.750-32',
                pet_id: 'pet-5',
                vet_id: 'u2',
                servico: 'Exame Hemograma + Bioquímico',
                vacina_tipo: null,
                data: amanha,
                hora: '09:30:00',
                valor: 240.00,
                status: 'confirmado',
                info_complementar: 'Jejum alimentar de 8 horas'
            },
            {
                id: 'ag-7',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-2',
                vet_id: 'u4',
                servico: 'Vacinação',
                vacina_tipo: 'V4 (Quádrupla Felina)',
                data: amanha,
                hora: '11:00:00',
                valor: 145.00,
                status: 'pendente',
                info_complementar: 'Carteirinha atualizada'
            },
            {
                id: 'ag-8',
                tutor_cpf: '742.851.960-85',
                pet_id: 'pet-9',
                vet_id: 'u4',
                servico: 'Banho & Tosa Completa',
                vacina_tipo: null,
                data: mais2,
                hora: '10:00:00',
                valor: 115.00,
                status: 'confirmado',
                info_complementar: 'Tosa na tesoura e limpeza auricular'
            },
            {
                id: 'ag-9',
                tutor_cpf: '153.509.460-56',
                pet_id: 'pet-4',
                vet_id: 'u2',
                servico: 'Cirurgia — Castração Eletiva',
                vacina_tipo: null,
                data: mais3,
                hora: '08:30:00',
                valor: 680.00,
                status: 'confirmado',
                info_complementar: 'Pré-operatório aprovado'
            },
            {
                id: 'ag-10',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-1',
                vet_id: 'u2',
                servico: 'Exame Ultrassonografia Abdominal',
                vacina_tipo: null,
                data: menos1,
                hora: '15:00:00',
                valor: 290.00,
                status: 'concluido',
                info_complementar: 'Laudo anexado no módulo clínico'
            },
            {
                id: 'ag-11',
                tutor_cpf: '619.472.830-22',
                pet_id: 'pet-7',
                vet_id: 'u2',
                servico: 'Consulta de Retorno',
                vacina_tipo: null,
                data: menos2,
                hora: '11:30:00',
                valor: 120.00,
                status: 'cancelado',
                info_complementar: 'Tutor solicitou reagendamento'
            },
            {
                id: 'ag-12',
                tutor_cpf: '384.291.750-32',
                pet_id: 'pet-5',
                vet_id: 'u2',
                servico: 'Vacinação',
                vacina_tipo: 'Gripe Canina',
                data: menos4,
                hora: '10:00:00',
                valor: 110.00,
                status: 'concluido',
                info_complementar: 'Sem intercorrências'
            },
            {
                id: 'ag-13',
                tutor_cpf: '153.509.460-56',
                pet_id: 'pet-3',
                vet_id: 'u4',
                servico: 'Banho & Tosa Higiênica',
                vacina_tipo: null,
                data: menos6,
                hora: '14:30:00',
                valor: 90.00,
                status: 'concluido',
                info_complementar: 'Atendimento concluído'
            },
            {
                id: 'ag-14',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-2',
                vet_id: 'u2',
                servico: 'Consulta Clínica Felina',
                vacina_tipo: null,
                data: mesAnt1,
                hora: '10:00:00',
                valor: 190.00,
                status: 'concluido',
                info_complementar: 'Avaliação preventiva anual'
            },
            {
                id: 'ag-15',
                tutor_cpf: '742.851.960-85',
                pet_id: 'pet-9',
                vet_id: 'u4',
                servico: 'Vacinação',
                vacina_tipo: 'V10 (Polivalente Canina)',
                data: mesAnt2,
                hora: '16:00:00',
                valor: 135.00,
                status: 'concluido',
                info_complementar: 'Lote registrado no prontuário'
            }
        ];

        const vacina_tipos = [
            { id: 'vac-1', nome: 'Antirrábica' },
            { id: 'vac-2', nome: 'V10 (Polivalente Canina)' },
            { id: 'vac-3', nome: 'V4 (Quádrupla Felina)' },
            { id: 'vac-4', nome: 'V5 (Quíntupla Felina)' },
            { id: 'vac-5', nome: 'Gripe Canina' },
            { id: 'vac-6', nome: 'Giárdia' },
            { id: 'vac-7', nome: 'Leishmaniose' },
            { id: 'vac-8', nome: 'Outro' }
        ];

        const raca_tipos = [
            { id: 'raca-1', especie: 'Canino', nome: 'Golden Retriever' },
            { id: 'raca-2', especie: 'Canino', nome: 'Bulldog Francês' },
            { id: 'raca-3', especie: 'Canino', nome: 'Border Collie' },
            { id: 'raca-4', especie: 'Canino', nome: 'Shih-Tzu' },
            { id: 'raca-5', especie: 'Canino', nome: 'Poodle' },
            { id: 'raca-6', especie: 'Canino', nome: 'SRD' },
            { id: 'raca-7', especie: 'Felino', nome: 'Siamês' },
            { id: 'raca-8', especie: 'Felino', nome: 'Persa' },
            { id: 'raca-9', especie: 'Felino', nome: 'Maine Coon' },
            { id: 'raca-10', especie: 'Felino', nome: 'SRD' },
            { id: 'raca-11', especie: 'Equino', nome: 'Mangalarga Marchador' },
            { id: 'raca-12', especie: 'Equino', nome: 'Quarto de Milha' },
            { id: 'raca-13', especie: 'Bovino', nome: 'Nelore' },
            { id: 'raca-14', especie: 'Suíno', nome: 'Mini Pig' },
            { id: 'raca-15', especie: 'Ovino', nome: 'Santa Inês' },
            { id: 'raca-16', especie: 'Outro', nome: 'Sem raça definida' }
        ];

        const historico_clinico = [
            {
                id: 'hc-1',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-1',
                veterinario_id: 'u2',
                crmv: 'CRMV-SP 00000',
                tipo: 'receita',
                vacina_tipo: null,
                data: menos1,
                detalhe: 'Condroprotetor (Condroitina + Glicosamina 500mg): administrar 1 comprimido por via oral a cada 24 horas por 30 dias.\nAtenção: paciente alérgico à Dipirona.'
            },
            {
                id: 'hc-2',
                tutor_cpf: '384.291.750-32',
                pet_id: 'pet-5',
                veterinario_id: 'u2',
                crmv: 'CRMV-SP 00000',
                tipo: 'vacina',
                vacina_tipo: 'Gripe Canina',
                data: menos4,
                detalhe: 'Aplicação intranasal dose anual — Lote BR-2026-88A · Validade 11/2027. Reação local ausente após observação de 15 min.'
            },
            {
                id: 'hc-3',
                tutor_cpf: '153.509.460-56',
                pet_id: 'pet-3',
                veterinario_id: 'u4',
                crmv: 'CRMV-SP 48210',
                tipo: 'receita',
                vacina_tipo: null,
                data: menos6,
                detalhe: 'Solução otológica limpa-orelhas: aplicar 3 gotas em cada conduto auditivo, massagear suavemente por 1 minuto, 2x ao dia por 7 dias.'
            },
            {
                id: 'hc-4',
                tutor_cpf: '742.851.960-85',
                pet_id: 'pet-9',
                veterinario_id: 'u4',
                crmv: 'CRMV-SP 48210',
                tipo: 'vacina',
                vacina_tipo: 'V10 (Polivalente Canina)',
                data: mesAnt2,
                detalhe: 'Dose de reforço anual subcutânea em região interescapular — Lote V10-994C.'
            }
        ];

        const documentos = [
            {
                id: 'doc-1',
                tutor_cpf: '529.982.247-25',
                pet_id: 'pet-1',
                nome: 'Ultrassom_Abdominal_Thor.pdf',
                mime_type: 'application/pdf',
                tamanho_bytes: 284672,
                created_at: `${menos1}T15:40:00Z`,
                storage_path: 'demo/pet-1/Ultrassom_Abdominal_Thor.pdf'
            },
            {
                id: 'doc-2',
                tutor_cpf: '153.509.460-56',
                pet_id: 'pet-3',
                nome: 'Carteira_Vacinacao_Bob.png',
                mime_type: 'image/png',
                tamanho_bytes: 162816,
                created_at: `${menos6}T11:15:00Z`,
                storage_path: 'demo/pet-3/Carteira_Vacinacao_Bob.png'
            },
            {
                id: 'doc-3',
                tutor_cpf: '384.291.750-32',
                pet_id: 'pet-5',
                nome: 'Hemograma_Pre_Checkup_Max.pdf',
                mime_type: 'application/pdf',
                tamanho_bytes: 198656,
                created_at: `${menos4}T10:20:00Z`,
                storage_path: 'demo/pet-5/Hemograma_Pre_Checkup_Max.pdf'
            }
        ];

        const arquivosDemo = {
            'demo/pet-1/Ultrassom_Abdominal_Thor.pdf': {
                nome: 'Ultrassom_Abdominal_Thor.pdf',
                resumo: 'Ultrassonografia Abdominal (Thor · Golden Retriever) — Fígado, baço, rins e bexiga com ecotextura e dimensões preservadas. Exame demonstrativo local.'
            },
            'demo/pet-3/Carteira_Vacinacao_Bob.png': {
                nome: 'Carteira_Vacinacao_Bob.png',
                resumo: 'Registro digitalizado da carteira de vacinação (Bob · Bulldog Francês) — V10 e Antirrábica em dia. Arquivo demonstrativo local.'
            },
            'demo/pet-5/Hemograma_Pre_Checkup_Max.pdf': {
                nome: 'Hemograma_Pre_Checkup_Max.pdf',
                resumo: 'Hemograma completo (Max · Border Collie) — Série vermelha e série branca dentro dos valores de referência caninos. Arquivo demonstrativo local.'
            }
        };

        const senhas = {
            'raphael.dias@dayvet.com': 'Veterin@ria',
            'lais.vet@dayvet.com': 'Veterin@ria',
            'douglas.funcionario@dayvet.com': 'Veterin@ria',
            'bruno.vet@dayvet.com': 'Veterin@ria'
        };

        return {
            configuracoes_clinica: [{
                id: true,
                hora_abertura: '08:00:00',
                hora_fechamento: '18:00:00',
                modo_restricao: 'comercial',
                funcionamento_fds: 'sabado'
            }],
            usuarios,
            tutores,
            pets,
            agendamentos,
            vacina_tipos,
            raca_tipos,
            historico_clinico,
            documentos,
            arquivosDemo,
            senhas
        };
    }

    function criarStorageMemoria() {
        const mapa = new Map();
        return {
            getItem(chave) { return mapa.has(chave) ? mapa.get(chave) : null; },
            setItem(chave, valor) { mapa.set(chave, String(valor)); },
            removeItem(chave) { mapa.delete(chave); }
        };
    }

    function obterStorageSeguro(storageInformado) {
        if (storageInformado) return storageInformado;
        try {
            if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage) {
                return globalThis.localStorage;
            }
        } catch (_) {}
        return criarStorageMemoria();
    }

    function lerBancoDemo(storage, chave) {
        try {
            const bruto = storage.getItem(chave);
            if (bruto) {
                const parsed = JSON.parse(bruto);
                if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tutores)) {
                    return parsed;
                }
            }
        } catch (_) {}
        const inicial = gerarSeedDemo();
        salvarBancoDemo(storage, chave, inicial);
        return inicial;
    }

    function salvarBancoDemo(storage, chave, db) {
        try {
            storage.setItem(chave, JSON.stringify(db));
        } catch (erro) {
            console.warn('Não foi possível gravar o estado demo no storage.', erro);
        }
    }

    function resetarDadosDemo(storageInformado, chave = CHAVE_STORAGE_DEMO) {
        const storage = obterStorageSeguro(storageInformado);
        try {
            storage.removeItem(chave);
        } catch (_) {}
        const novoEstado = gerarSeedDemo();
        salvarBancoDemo(storage, chave, novoEstado);
        return novoEstado;
    }

    function lerArquivoParaDataUrl(arquivo) {
        return new Promise(resolve => {
            if (typeof FileReader === 'undefined' || !arquivo || arquivo.size > 524288) {
                resolve(null);
                return;
            }
            try {
                const leitor = new FileReader();
                leitor.onload = () => resolve(typeof leitor.result === 'string' ? leitor.result : null);
                leitor.onerror = () => resolve(null);
                leitor.readAsDataURL(arquivo);
            } catch (_) {
                resolve(null);
            }
        });
    }

    function criarClienteDemo(opcoes = {}) {
        const storage = obterStorageSeguro(opcoes.storage);
        const chave = opcoes.chave || CHAVE_STORAGE_DEMO;
        let sessaoId = null;
        let listenerAuth = null;
        let sequencia = 100;

        function carregar() {
            return lerBancoDemo(storage, chave);
        }

        function persistir(db) {
            salvarBancoDemo(storage, chave, db);
        }

        function clonar(valor) {
            return JSON.parse(JSON.stringify(valor));
        }

        function escaparTexto(valor) {
            return String(valor ?? '').replace(/[&<>"']/g, c => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            })[c]);
        }

        return {
            ehDemo: true,

            async rpc(nome, args = {}) {
                const db = carregar();
                if (nome === 'resolver_login') {
                    const bruto = String(args.p_identificador || '').trim().toLowerCase();
                    if (!bruto) return { data: null, error: null };
                    const digitos = bruto.replace(/\D/g, '');
                    const conta = (db.usuarios || []).find(u =>
                        u.active && !u.deleted_at && (
                            String(u.usuario || '').toLowerCase() === bruto ||
                            String(u.email || '').toLowerCase() === bruto ||
                            (digitos.length === 11 && String(u.cpf || '').replace(/\D/g, '') === digitos)
                        )
                    );
                    return { data: conta ? conta.email : null, error: null };
                }
                if (nome === 'marcar_senha_alterada') {
                    const conta = (db.usuarios || []).find(u => u.id === sessaoId);
                    if (conta) {
                        conta.must_change = false;
                        persistir(db);
                    }
                    return { data: null, error: null };
                }
                return { data: null, error: { message: `RPC desconhecida: ${nome}` } };
            },

            auth: {
                onAuthStateChange(callback) {
                    listenerAuth = callback;
                    return { data: { subscription: { unsubscribe() { listenerAuth = null; } } } };
                },
                async getSession() {
                    if (!sessaoId) return { data: { session: null }, error: null };
                    const db = carregar();
                    const conta = (db.usuarios || []).find(u => u.id === sessaoId);
                    return {
                        data: { session: conta ? { user: { id: conta.id, email: conta.email } } : null },
                        error: null
                    };
                },
                async signInWithPassword({ email, password }) {
                    const db = carregar();
                    const emailNorm = String(email || '').trim().toLowerCase();
                    const conta = (db.usuarios || []).find(u => String(u.email || '').toLowerCase() === emailNorm);
                    const senhaEsperada = db.senhas?.[emailNorm] ?? db.senhas?.[conta?.email];
                    if (!conta || !conta.active || conta.deleted_at || password !== senhaEsperada) {
                        return { data: { user: null }, error: { message: 'Invalid login credentials' } };
                    }
                    sessaoId = conta.id;
                    return { data: { user: { id: conta.id, email: conta.email } }, error: null };
                },
                async updateUser({ password }) {
                    const db = carregar();
                    const conta = (db.usuarios || []).find(u => u.id === sessaoId);
                    if (!conta) return { data: { user: null }, error: { message: 'Sessão demo não encontrada.' } };
                    db.senhas ||= {};
                    db.senhas[String(conta.email).toLowerCase()] = password;
                    persistir(db);
                    return { data: { user: { id: conta.id, email: conta.email } }, error: null };
                },
                async resetPasswordForEmail() {
                    return { data: {}, error: null };
                },
                async signOut() {
                    sessaoId = null;
                    return { error: null };
                },
                _emitirEvento(evento) {
                    if (listenerAuth) listenerAuth(evento);
                }
            },

            from(tabela) {
                let operacao = 'select';
                let dadosEscrita = null;
                const filtros = [];
                const ordenacoes = [];

                const executar = () => {
                    const db = carregar();
                    const lista = db[tabela];
                    if (!Array.isArray(lista)) {
                        return { data: null, error: { message: `Tabela demo desconhecida: ${tabela}` } };
                    }

                    const corresponde = reg => filtros.every(([col, val]) => reg[col] === val);

                    if (operacao === 'select') {
                        let resultado = lista.filter(corresponde).map(clonar);
                        if (ordenacoes.length) {
                            resultado.sort((a, b) => {
                                for (const [col, asc] of ordenacoes) {
                                    const va = String(a[col] ?? '');
                                    const vb = String(b[col] ?? '');
                                    const cmp = va.localeCompare(vb);
                                    if (cmp !== 0) return asc ? cmp : -cmp;
                                }
                                return 0;
                            });
                        }
                        return { data: resultado, error: null };
                    }

                    if (operacao === 'insert') {
                        const itens = Array.isArray(dadosEscrita) ? dadosEscrita : [dadosEscrita];
                        const inseridos = [];
                        for (const item of itens) {
                            if (tabela === 'tutores' && lista.some(t => t.cpf === item.cpf)) {
                                return { data: null, error: { message: 'CPF já cadastrado para outro tutor.' } };
                            }
                            const novo = clonar(item);
                            if (tabela !== 'tutores' && tabela !== 'configuracoes_clinica' && !novo.id) {
                                novo.id = `demo-${tabela}-${++sequencia}-${Date.now().toString(36)}`;
                            }
                            if (tabela === 'documentos' && !novo.created_at) {
                                novo.created_at = new Date().toISOString();
                            }
                            lista.push(novo);
                            inseridos.push(clonar(novo));
                        }
                        persistir(db);
                        return { data: inseridos, error: null };
                    }

                    if (operacao === 'update') {
                        const atualizados = [];
                        for (const reg of lista) {
                            if (!corresponde(reg)) continue;
                            const cpfAnterior = tabela === 'tutores' ? reg.cpf : null;
                            Object.assign(reg, clonar(dadosEscrita));
                            if (tabela === 'tutores' && cpfAnterior && reg.cpf && reg.cpf !== cpfAnterior) {
                                (db.pets || []).forEach(p => { if (p.tutor_cpf === cpfAnterior) p.tutor_cpf = reg.cpf; });
                                (db.agendamentos || []).forEach(a => { if (a.tutor_cpf === cpfAnterior) a.tutor_cpf = reg.cpf; });
                                (db.historico_clinico || []).forEach(h => { if (h.tutor_cpf === cpfAnterior) h.tutor_cpf = reg.cpf; });
                                (db.documentos || []).forEach(d => { if (d.tutor_cpf === cpfAnterior) d.tutor_cpf = reg.cpf; });
                            }
                            atualizados.push(clonar(reg));
                        }
                        persistir(db);
                        return { data: atualizados, error: null };
                    }

                    if (operacao === 'delete') {
                        const removidos = [];
                        for (let i = lista.length - 1; i >= 0; i--) {
                            if (!corresponde(lista[i])) continue;
                            removidos.unshift(clonar(lista[i]));
                            lista.splice(i, 1);
                        }
                        persistir(db);
                        return { data: removidos, error: null };
                    }

                    return { data: [], error: null };
                };

                const builder = {
                    select() { return builder; },
                    order(coluna, opts = {}) {
                        ordenacoes.push([coluna, opts.ascending !== false]);
                        return builder;
                    },
                    eq(coluna, valor) {
                        filtros.push([coluna, valor]);
                        return builder;
                    },
                    insert(dados) {
                        operacao = 'insert';
                        dadosEscrita = dados;
                        return builder;
                    },
                    update(dados) {
                        operacao = 'update';
                        dadosEscrita = dados;
                        return builder;
                    },
                    delete() {
                        operacao = 'delete';
                        return builder;
                    },
                    range(inicio, fim) {
                        const res = executar();
                        if (res.error) return Promise.resolve(res);
                        return Promise.resolve({ data: res.data.slice(inicio, fim + 1), error: null });
                    },
                    single() {
                        const res = executar();
                        if (res.error) return Promise.resolve(res);
                        if (!res.data.length) {
                            return Promise.resolve({ data: null, error: { message: 'Registro não encontrado.' } });
                        }
                        return Promise.resolve({ data: res.data[0], error: null });
                    },
                    maybeSingle() {
                        const res = executar();
                        if (res.error) return Promise.resolve(res);
                        return Promise.resolve({ data: res.data[0] || null, error: null });
                    },
                    then(resolve, reject) {
                        return Promise.resolve(executar()).then(resolve, reject);
                    }
                };
                return builder;
            },

            storage: {
                from() {
                    return {
                        async upload(caminho, arquivo) {
                            const db = carregar();
                            db.arquivosDemo ||= {};
                            const dataUrl = await lerArquivoParaDataUrl(arquivo);
                            db.arquivosDemo[caminho] = {
                                nome: arquivo?.name || caminho,
                                mimeType: arquivo?.type || 'application/octet-stream',
                                tamanhoBytes: arquivo?.size || 0,
                                dataUrl,
                                resumo: `Documento anexado no modo demonstração local (${arquivo?.name || caminho}).`
                            };
                            persistir(db);
                            return { data: { path: caminho }, error: null };
                        },
                        async remove(caminhos) {
                            const db = carregar();
                            db.arquivosDemo ||= {};
                            (Array.isArray(caminhos) ? caminhos : [caminhos]).forEach(c => {
                                delete db.arquivosDemo[c];
                            });
                            persistir(db);
                            return { data: [], error: null };
                        },
                        async createSignedUrl(caminho) {
                            const db = carregar();
                            const item = db.arquivosDemo?.[caminho];
                            if (item?.dataUrl) {
                                return { data: { signedUrl: item.dataUrl }, error: null };
                            }
                            const titulo = escaparTexto(item?.nome || caminho.split('/').pop() || 'Documento');
                            const resumo = escaparTexto(item?.resumo || 'Visualização simulada no modo demonstração local.');
                            const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title><style>body{font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#F7F5F0;color:#1F2421;margin:0;padding:40px}main{max-width:680px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E0D8;border-radius:16px;padding:32px;box-shadow:0 4px 16px rgba(31,36,33,.06)}.tag{display:inline-block;padding:4px 10px;border-radius:999px;background:#EAF4EE;color:#1B5E42;font-size:12px;font-weight:700;border:1px solid #C3DFCE}h1{font-size:20px;margin:14px 0 8px}p{color:#5C6660;line-height:1.6;font-size:14px}</style></head><body><main><span class="tag">Modo Demonstração · Anexo Local</span><h1>${titulo}</h1><p>${resumo}</p></main></body></html>`;
                            if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                                const blobUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
                                return { data: { signedUrl: blobUrl }, error: null };
                            }
                            return { data: { signedUrl: `data:text/html;charset=utf-8,${encodeURIComponent(html)}` }, error: null };
                        }
                    };
                }
            },

            functions: {
                async invoke(nome, { body = {} } = {}) {
                    if (nome !== 'admin-criar-usuario') {
                        return { data: null, error: { message: `Função demo desconhecida: ${nome}` } };
                    }
                    const db = carregar();
                    const email = String(body.email || '').trim().toLowerCase();
                    const cpf = String(body.cpf || '').trim();
                    if ((db.usuarios || []).some(u => u.cpf === cpf || String(u.email || '').toLowerCase() === email)) {
                        return { data: null, error: { message: 'Usuário com mesmo CPF ou e-mail já cadastrado.' } };
                    }
                    const baseUsuario = String(body.nome || email.split('@')[0] || 'usuario')
                        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                        .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'usuario';
                    const usuario = `${baseUsuario}_${String(db.usuarios.length + 1)}`;
                    const senhaTemporaria = `DayVet#${Math.floor(1000 + Math.random() * 9000)}A`;
                    const novoUsuario = {
                        id: `demo-user-${++sequencia}-${Date.now().toString(36)}`,
                        usuario,
                        nome: body.nome,
                        cpf,
                        email,
                        role: body.role || 'funcionario',
                        crm: body.crm || null,
                        crm_validade: body.crm_validade || null,
                        must_change: true,
                        active: true,
                        deleted_at: null
                    };
                    db.usuarios.push(novoUsuario);
                    db.senhas ||= {};
                    db.senhas[email] = senhaTemporaria;
                    persistir(db);
                    return {
                        data: { usuario: clonar(novoUsuario), senha_temporaria: senhaTemporaria },
                        error: null
                    };
                }
            }
        };
    }

    return {
        CHAVE_STORAGE_DEMO,
        gerarSeedDemo,
        criarClienteDemo,
        resetarDadosDemo,
        carregarDados,
        mapearTutor,
        mapearPet,
        mapearAgendamento,
        mapearHistorico,
        mapearDocumento,
        mapearUsuario,
        mapearConfiguracao,
        paraTutor,
        paraPet,
        paraAgendamento,
        paraHistorico
    };
});
