
const CHAVE_STORAGE = 'kanbanEstadoOperacional';


let listaTarefas = JSON.parse(localStorage.getItem(CHAVE_STORAGE)) || [];


let instanciaGrafico = null;


const form = document.getElementById('form-tarefa');
const inputId = document.getElementById('tarefa-id');
const inputTitulo = document.getElementById('titulo');
const inputDescricao = document.getElementById('descricao');
const inputPrioridade = document.getElementById('prioridade');
const inputPrazo = document.getElementById('prazo');
const tituloForm = document.getElementById('titulo-form');
const btnCancelar = document.getElementById('btn-cancelar');


function salvarDados() {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(listaTarefas));
}


form.addEventListener('submit', function(evento) {
    evento.preventDefault();

    const idEdicao = inputId.value;
    const titulo = inputTitulo.value.trim();
    const descricao = inputDescricao.value.trim();
    const prioridade = inputPrioridade.value;
    const prazo = inputPrazo.value;

    if (!titulo || !descricao || !prioridade || !prazo) return;

    if (idEdicao) {

        const index = listaTarefas.findIndex(t => t.id === idEdicao);
        if (index !== -1) {
            listaTarefas[index].titulo = titulo;
            listaTarefas[index].descricao = descricao;
            listaTarefas[index].prioridade = prioridade;
            listaTarefas[index].prazo = prazo;
        }
        resetarFormulario();
    } else {
        
        const registroTarefaKanban = {
            id: Date.now().toString(),
            titulo: titulo,
            descricao: descricao,
            prioridade: prioridade,
            prazo: prazo,
            situacao: 'a_fazer'
        };
        listaTarefas.push(registroTarefaKanban);
        form.reset();
    }

    salvarDados();
    sincronizarEstadoQuadro();
});


function prepararEdicao(id) {
    const tarefa = listaTarefas.find(t => t.id === id);
    if (!tarefa) return;

    inputId.value = tarefa.id;
    inputTitulo.value = tarefa.titulo;
    inputDescricao.value = tarefa.descricao;
    inputPrioridade.value = tarefa.prioridade;
    inputPrazo.value = tarefa.prazo;

    tituloForm.textContent = 'Editar Tarefa';
    btnCancelar.classList.remove('oculto');
    inputTitulo.focus();
}

function resetarFormulario() {
    form.reset();
    inputId.value = '';
    tituloForm.textContent = 'Nova Tarefa';
    btnCancelar.classList.add('oculto');
}

btnCancelar.addEventListener('click', resetarFormulario);


function excluirTarefa(id) {
    
    const confirmou = confirm('Tem certeza que deseja excluir esta tarefa permanentemente?');
    if (!confirmou) return;

    listaTarefas = listaTarefas.filter(t => t.id !== id);
    
  
    if (inputId.value === id) resetarFormulario();

    salvarDados();
    sincronizarEstadoQuadro();
}


function moverTarefa(id, novaSituacao) {
    const tarefa = listaTarefas.find(t => t.id === id);
    if (tarefa) {
        tarefa.situacao = novaSituacao;
        salvarDados();
        sincronizarEstadoQuadro();
    }
}


function formatarData(dataISO) {
    const [ano, mes, dia] = dataISO.split('-');
    return `${dia}/${mes}/${ano}`;
}


function sincronizarEstadoQuadro() {
    const colAFazer = document.getElementById('col-a-fazer');
    const colEmAndamento = document.getElementById('col-em-andamento');
    const colConcluidas = document.getElementById('col-concluidas');

    colAFazer.innerHTML = '';
    colEmAndamento.innerHTML = '';
    colConcluidas.innerHTML = '';

    
    const sequenciaVisualTarefas = [...listaTarefas];

    sequenciaVisualTarefas.forEach(tarefa => {
        const cartao = document.createElement('div');
        cartao.className = `cartao prioridade-${tarefa.prioridade}`;

        
        let botoesMovimento = '';
        if (tarefa.situacao === 'a_fazer') {
            botoesMovimento = `<button onclick="moverTarefa('${tarefa.id}', 'em_andamento')">Iniciar →</button>`;
        } else if (tarefa.situacao === 'em_andamento') {
            botoesMovimento = `
                <button onclick="moverTarefa('${tarefa.id}', 'a_fazer')">← Voltar</button>
                <button onclick="moverTarefa('${tarefa.id}', 'concluidas')">Concluir →</button>
            `;
        } else if (tarefa.situacao === 'concluidas') {
            botoesMovimento = `<button onclick="moverTarefa('${tarefa.id}', 'em_andamento')">← Reabrir</button>`;
        }

        cartao.innerHTML = `
            <h4>${tarefa.titulo}</h4>
            <p>${tarefa.descricao}</p>
            <div class="cartao-meta">
                <span>Prioridade: <strong>${tarefa.prioridade.toUpperCase()}</strong></span>
                <span>Prazo: ${formatarData(tarefa.prazo)}</span>
            </div>
            <div class="acoes-cartao">
                ${botoesMovimento}
                <button onclick="prepararEdicao('${tarefa.id}')">Editar</button>
                <button class="btn-excluir" onclick="excluirTarefa('${tarefa.id}')">Excluir</button>
            </div>
        `;

        if (tarefa.situacao === 'a_fazer') colAFazer.appendChild(cartao);
        else if (tarefa.situacao === 'em_andamento') colEmAndamento.appendChild(cartao);
        else if (tarefa.situacao === 'concluidas') colConcluidas.appendChild(cartao);
    });

    atualizarIndicadoresEGrafico();
}


function atualizarIndicadoresEGrafico() {
   
    const quantitativoSituacoes = {
        aFazer: listaTarefas.filter(t => t.situacao === 'a_fazer').length,
        emAndamento: listaTarefas.filter(t => t.situacao === 'em_andamento').length,
        concluidas: listaTarefas.filter(t => t.situacao === 'concluidas').length
    };

    document.getElementById('cont-a-fazer').textContent = quantitativoSituacoes.aFazer;
    document.getElementById('cont-em-andamento').textContent = quantitativoSituacoes.emAndamento;
    document.getElementById('cont-concluidas').textContent = quantitativoSituacoes.concluidas;

    atualizarDistribuicaoKanban(quantitativoSituacoes);
}


function atualizarDistribuicaoKanban(dados) {
    const ctx = document.getElementById('grafico-kanban').getContext('2d');
    const valores = [dados.aFazer, dados.emAndamento, dados.concluidas];
    const total = valores.reduce((acc, val) => acc + val, 0);

    if (instanciaGrafico) {
        instanciaGrafico.data.datasets[0].data = total === 0 ? [1] : valores;
        instanciaGrafico.data.labels = total === 0 ? ['Sem tarefas'] : ['A fazer', 'Em andamento', 'Concluídas'];
        instanciaGrafico.data.datasets[0].backgroundColor = total === 0 ? ['#cbd5e1'] : ['#3498db', '#f1c40f', '#2ecc71'];
        instanciaGrafico.update();
        return;
    }

    
    instanciaGrafico = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: total === 0 ? ['Sem tarefas'] : ['A fazer', 'Em andamento', 'Concluídas'],
            datasets: [{
                data: total === 0 ? [1] : valores,
                backgroundColor: total === 0 ? ['#cbd5e1'] : ['#3498db', '#f1c40f', '#2ecc71'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}


sincronizarEstadoQuadro();