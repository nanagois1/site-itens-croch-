
const form = document.getElementById("form");
const gallery = document.getElementById("gallery");
const formLinha = document.getElementById("formLinha");
const listaLinhas = document.getElementById("listaLinhas");
const formPasta = document.getElementById("formPasta");
const campoLinha = document.getElementById("linha");
const campoOutraLinha = document.getElementById("outraLinha");

campoLinha.addEventListener("change", () => {
  const outra = campoLinha.value === "Outra";

  campoOutraLinha.style.display = outra ? "block" : "none";
  campoOutraLinha.required = outra;

  if (!outra) {
    campoOutraLinha.value = "";
  }
});

let modoExcluirLinhas = false;
let linhasSelecionadas = new Set();
let userId = null;
let itens = [];
let pastas = [];

/* AUTENTICAÇÃO */

auth.onAuthStateChanged(async user => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  userId = user.uid;

  try {
    const doc = await db.collection("users").doc(userId).get();

    if (doc.exists && doc.data().theme) {
      document.documentElement.style.setProperty(
        "--primary",
        doc.data().theme
      );
    }

    await Promise.all([
  carregarItens(),
  carregarLinhas(),
  carregarPastas()
]);

configurarLixeiraLinhas();
    
    const pagina = localStorage.getItem("paginaAtual") || "inicio";
    mostrarPagina(pagina);

  } catch (error) {
    console.error("Erro ao carregar dados:", error);
    alert("Não foi possível carregar seus dados. Confira sua conexão.");
  }
});

/* NAVEGAÇÃO */

function toggleMenu() {
  document.getElementById("menu").classList.toggle("aberto");
}

function mostrarPagina(pagina) {
  localStorage.setItem("paginaAtual", pagina);

  document.getElementById("menu").classList.remove("aberto");

  document.getElementById("paginaInicio").style.display =
    pagina === "inicio" ? "block" : "none";

  document.getElementById("paginaAdicionar").style.display =
    pagina === "adicionar" ? "block" : "none";

  document.getElementById("paginaLinhas").style.display =
    pagina === "linhas" ? "block" : "none";

  if (pagina === "inicio") {
    mostrarConteudoInicio();
  }
  const lixeira = document.getElementById("botaoLixeiraLinhas");

if (lixeira) {
  lixeira.style.display = pagina === "linhas" ? "grid" : "none";
}
}
/* PEÇAS */

async function carregarItens() {
  if (!userId) return;

  try {
    const snapshot = await db.collection("users")
      .doc(userId)
      .collection("items")
      .get();

    itens = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    mostrarConteudoInicio();

  } catch (error) {
    console.error("Erro ao carregar peças:", error);
    throw error;
  }
}

async function carregarLinhas() {
  if (!userId) return;

  listaLinhas.innerHTML = "";

  configurarLixeiraLinhas();

  try {
    const snapshot = await db.collection("users")
      .doc(userId)
      .collection("linhas")
      .get();

    snapshot.forEach(doc => {
      criarCardLinha(doc.id, doc.data());
    });

  } catch (error) {
    console.error(error);
  }
}

function criarCardLinha(id, linha) {
  const card = document.createElement("div");
  card.className = "pasta-card";

  // Usa a cor hexadecimal salva no Firebase
  const cor = /^#[0-9A-Fa-f]{6}$/.test(linha.cor)
    ? linha.cor
    : "#a7b7e7";

  card.style.setProperty("border", `3px solid ${cor}`, "important");

  const titulo = document.createElement("h3");
  titulo.textContent = linha.nome;

  const corTexto = document.createElement("p");
  corTexto.textContent = "Cor: " + linha.cor;

  const quantidade = document.createElement("p");
  quantidade.textContent = "Quantidade: " + linha.quantidade;

  const menos = document.createElement("button");
  menos.textContent = "−";

  const mais = document.createElement("button");
  mais.textContent = "+";

  
async function atualizar(valor) {
  const novaQuantidade = Math.max(0, linha.quantidade + valor);

  try {
    const referencia = db.collection("users")
      .doc(userId)
      .collection("linhas")
      .doc(id);

    if (novaQuantidade === 0) {
      if (!confirm(`Deseja remover a linha "${linha.nome}"?`)) {
        return;
      }

      await referencia.delete();
    } else {
      await referencia.update({
        quantidade: novaQuantidade
      });
    }

    await carregarLinhas();

  } catch (error) {
    console.error(error);
    alert("Não foi possível atualizar a linha.");
  }
}


  menos.onclick = e => {
    e.stopPropagation();
    atualizar(-1);
  };

  mais.onclick = e => {
    e.stopPropagation();
    atualizar(1);
  };

  // Selecionar linha para apagar
  card.onclick = () => {
    if (!modoExcluirLinhas) return;

    if (linhasSelecionadas.has(id)) {
      linhasSelecionadas.delete(id);
      card.classList.remove("linha-selecionada");
    } else {
      linhasSelecionadas.add(id);
      card.classList.add("linha-selecionada");
    }

    atualizarBotaoLixeira();
  };

  card.append(titulo, corTexto, quantidade, menos, mais);
  listaLinhas.appendChild(card);
}

/* LIXEIRA DO BAÚ DE LINHAS */

function configurarLixeiraLinhas() {
  let botao = document.getElementById("botaoLixeiraLinhas");

  if (botao) return;

  botao = document.createElement("button");
  botao.id = "botaoLixeiraLinhas";
  botao.className = "botao-lixeira-linhas";
  botao.textContent = "🗑️";
  botao.title = "Selecionar linhas para apagar";

  botao.onclick = async () => {
    if (!modoExcluirLinhas) {
      modoExcluirLinhas = true;
      linhasSelecionadas.clear();
      atualizarBotaoLixeira();
      return;
    }

    if (linhasSelecionadas.size === 0) {
      modoExcluirLinhas = false;
      atualizarBotaoLixeira();
      return;
    }

    if (!confirm(`Deseja apagar ${linhasSelecionadas.size} linha(s) selecionada(s)?`)) {
      return;
    }

    try {
      const exclusoes = [...linhasSelecionadas].map(id =>
        db.collection("users")
          .doc(userId)
          .collection("linhas")
          .doc(id)
          .delete()
      );

      await Promise.all(exclusoes);

      modoExcluirLinhas = false;
      linhasSelecionadas.clear();

      await carregarLinhas();

    } catch (error) {
      console.error(error);
      alert("Não foi possível apagar as linhas.");
    }
  };

  document.body.appendChild(botao);
  atualizarBotaoLixeira();
}

function atualizarBotaoLixeira() {
  const botao = document.getElementById("botaoLixeiraLinhas");
  if (!botao) return;

  if (!modoExcluirLinhas) {
    botao.textContent = "🗑️";
    botao.title = "Selecionar linhas para apagar";
  } else if (linhasSelecionadas.size === 0) {
    botao.textContent = "Cancelar";
    botao.title = "Cancelar seleção";
  } else {
    botao.textContent = `Excluir (${linhasSelecionadas.size})`;
    botao.title = "Apagar linhas selecionadas";
  }
}

async function removerItem(id) {
  if (!confirm("Deseja remover esta peça?")) return;

  try {
    await db.collection("users")
      .doc(userId)
      .collection("items")
      .doc(id)
      .delete();

    await carregarItens();

  } catch (error) {
    console.error(error);
    alert("Erro ao remover peça.");
  }
}

/* PASTAS */

formPasta.addEventListener("submit", async e => {
  e.preventDefault();

  if (!userId) return;

  const nome = document.getElementById("nomePasta").value.trim();

  if (!nome) return;

  try {
    await db.collection("users")
      .doc(userId)
      .collection("pastas")
      .add({
        nome,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    formPasta.reset();

    await carregarPastas();
    mostrarPagina("inicio");

  } catch (error) {
    console.error(error);
    alert("Erro ao criar pasta.");
  }
});

async function carregarPastas() {
  if (!userId) return;

  const snapshot = await db.collection("users")
    .doc(userId)
    .collection("pastas")
    .orderBy("createdAt")
    .get();

  pastas = snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));

  mostrarPastas();
}

function mostrarPastas() {
  mostrarConteudoInicio();
}

/* PÁGINA INICIAL */

function mostrarConteudoInicio() {
  gallery.innerHTML = "";

  // Mostrar pastas primeiro

  pastas.forEach(pasta => {
    const card = document.createElement("div");
    card.className = "card pasta-card";

    const fundo = document.createElement("div");
    fundo.className = "pasta-fundo";

    const info = document.createElement("div");
    info.className = "info";

    const titulo = document.createElement("h3");
    titulo.textContent = pasta.nome;

    const pecasDaPasta = itens.filter(
      item => item.pastaId === pasta.id
    );

    const previa = document.createElement("div");
    previa.className = "previa-pasta";

    pecasDaPasta.slice(0, 4).forEach(item => {
      const imagem = document.createElement("img");
      imagem.src = item.image;
      imagem.alt = "";

      previa.appendChild(imagem);
    });

    if (pecasDaPasta.length === 0) {
      previa.textContent = "Pasta vazia";
    }

    const abrir = document.createElement("button");
    abrir.textContent = "Abrir pasta";
    abrir.onclick = () => abrirPasta(pasta);

    info.append(titulo, previa, abrir);
    card.append(fundo, info);

    gallery.appendChild(card);
  });

  // Mostrar somente peças soltas

  const pecasSoltas = itens.filter(item => !item.pastaId);

  pecasSoltas.forEach(item => {
    gallery.appendChild(criarCardPeca(item, false));
  });
}

/* CARTÃO DE PEÇA */

function criarCardPeca(item, dentroDaPasta, pasta = null) {
  const card = document.createElement("div");
  card.className = "card";

  const img = document.createElement("img");
  img.src = item.image;
  img.alt = "Peça de crochê";

  const info = document.createElement("div");
  info.className = "info";

  const linha = document.createElement("p");
  linha.textContent = "Linha: " + item.linha;

  const cor = document.createElement("p");
  cor.textContent = "Cor: " + item.cor;

  info.append(linha, cor);

  if (item.link) {
    const link = document.createElement("a");
    link.href = item.link;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Abrir link";

    info.appendChild(link);
  }

  if (dentroDaPasta && pasta) {
    const retirar = document.createElement("button");
    retirar.textContent = "Retirar da pasta";
    retirar.onclick = () => retirarDaPasta(item, pasta);

    info.appendChild(retirar);
  }

  const editar = document.createElement("button");
editar.textContent = "Editar linha";
editar.onclick = () => editarLinha(item);
info.appendChild(editar);
  const remover = document.createElement("button");
  remover.textContent = "Remover";
  remover.onclick = () => removerItem(item.id);

  info.appendChild(remover);

  card.append(img, info);

  return card;
}
async function editarLinha(item) {
  const opcoes = ["Fina", "Média", "Grossa"];

  const escolha = prompt(
    `Escolha a espessura da linha:\n
1 - Fina
2 - Média
3 - Grossa
4 - Outra`,
    opcoes.includes(item.linha) ? opcoes.indexOf(item.linha) + 1 : 4
  );

  if (escolha === null) return;

  let novaLinha;

  if (escolha === "1") novaLinha = "Fina";
  else if (escolha === "2") novaLinha = "Média";
  else if (escolha === "3") novaLinha = "Grossa";
  else if (escolha === "4") {
    novaLinha = prompt("Digite o tipo de linha:");

    if (novaLinha === null || !novaLinha.trim()) return;

    novaLinha = novaLinha.trim();
  } else {
    alert("Opção inválida.");
    return;
  }

  try {
    await db.collection("users")
      .doc(userId)
      .collection("items")
      .doc(item.id)
      .update({ linha: novaLinha });

    await carregarItens();

  } catch (error) {
    console.error(error);
    alert("Não foi possível editar a linha.");
  }
}

/* ABRIR PASTA */

function abrirPasta(pasta) {
  gallery.innerHTML = "";

  const voltar = document.createElement("button");
  voltar.textContent = "← Voltar";
  voltar.onclick = mostrarConteudoInicio;

  const titulo = document.createElement("h2");
  titulo.className = "titulo-pasta";
  titulo.textContent = pasta.nome;

  // BOTÃO ADICIONAR PEÇAS

  const botaoAdicionar = document.createElement("button");
  botaoAdicionar.textContent = "+ Adicionar peças";

  // BOTÃO APAGAR SOMENTE A PASTA

  const apagarPasta = document.createElement("button");
  apagarPasta.textContent = "Apagar somente a pasta";
  apagarPasta.onclick = () => excluirPasta(pasta, false);

  // BOTÃO APAGAR PASTA E PEÇAS

  const apagarTudo = document.createElement("button");
  apagarTudo.textContent = "Apagar pasta e todas as peças";
  apagarTudo.onclick = () => excluirPasta(pasta, true);

  // MENU FLUTUANTE

  const menuAcoes = document.createElement("div");
  menuAcoes.className = "menu-acoes-pasta";

  const bolinha = document.createElement("button");
  bolinha.className = "botao-bolinha-pasta";
  bolinha.textContent = "⋮";
  bolinha.title = "Ações da pasta";
  bolinha.setAttribute("aria-label", "Abrir ações da pasta");

  const opcoes = document.createElement("div");
  opcoes.className = "opcoes-pasta";

  bolinha.onclick = () => {
    opcoes.classList.toggle("aberto");
  };

  opcoes.append(botaoAdicionar, apagarPasta, apagarTudo);
  menuAcoes.append(bolinha, opcoes);

  // ÁREA DE ADICIONAR PEÇAS

  const areaAdicionar = document.createElement("div");
  areaAdicionar.className = "area-adicionar-pasta";
  areaAdicionar.style.display = "none";

  botaoAdicionar.onclick = () => {
    const estaAberto = areaAdicionar.style.display !== "none";

    areaAdicionar.style.display = estaAberto ? "none" : "block";

    botaoAdicionar.textContent = estaAberto
      ? "+ Adicionar peças"
      : "− Fechar seleção";

    opcoes.classList.remove("aberto");
  };

  // PEÇAS QUE ESTÃO FORA DE PASTAS

  const pecasSoltas = itens.filter(item => !item.pastaId);

  const tituloSelecao = document.createElement("h3");
  tituloSelecao.textContent = "Escolha as peças para adicionar:";

  areaAdicionar.appendChild(tituloSelecao);

  if (pecasSoltas.length === 0) {
    const aviso = document.createElement("p");
    aviso.textContent = "Não há peças soltas para adicionar.";

    areaAdicionar.appendChild(aviso);

  } else {
    const lista = document.createElement("div");
    lista.className = "lista-selecao-pecas";

    const selecionadas = [];

    pecasSoltas.forEach(item => {
      const label = document.createElement("label");
      label.className = "item-selecao-pasta";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";

      const imagem = document.createElement("img");
      imagem.src = item.image;
      imagem.alt = "Selecionar peça";

      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          selecionadas.push(item.id);
          label.classList.add("selecionado");

        } else {
          const indice = selecionadas.indexOf(item.id);

          if (indice !== -1) {
            selecionadas.splice(indice, 1);
          }

          label.classList.remove("selecionado");
        }
      });

      label.append(checkbox, imagem);
      lista.appendChild(label);
    });

    // CONFIRMAR SELEÇÃO

    const confirmar = document.createElement("button");
    confirmar.textContent = "Adicionar selecionadas";

    confirmar.onclick = async () => {
      if (selecionadas.length === 0) {
        alert("Selecione pelo menos uma peça.");
        return;
      }

      try {
        const atualizacoes = selecionadas.map(id =>
          db.collection("users")
            .doc(userId)
            .collection("items")
            .doc(id)
            .update({ pastaId: pasta.id })
        );

        await Promise.all(atualizacoes);

        await carregarItens();
        abrirPasta(pasta);

      } catch (error) {
        console.error(error);
        alert("Não foi possível adicionar as peças.");
      }
    };

    areaAdicionar.append(lista, confirmar);
  }

  // PEÇAS QUE JÁ ESTÃO DENTRO DA PASTA

  const galeria = document.createElement("div");
  galeria.className = "galeria-pasta";

  const pecasDaPasta = itens.filter(
    item => item.pastaId === pasta.id
  );

  if (pecasDaPasta.length === 0) {
    const vazio = document.createElement("p");
    vazio.textContent = "Esta pasta ainda está vazia.";

    galeria.appendChild(vazio);
  }

  pecasDaPasta.forEach(item => {
    galeria.appendChild(criarCardPeca(item, true, pasta));
  });

  gallery.append(
    voltar,
    titulo,
    areaAdicionar,
    galeria,
    menuAcoes
  );
}

/* RETIRAR PEÇA DA PASTA */

async function retirarDaPasta(item, pasta) {
  if (!confirm("Deseja retirar esta peça da pasta?")) return;

  try {
    await db.collection("users")
      .doc(userId)
      .collection("items")
      .doc(item.id)
      .update({
        pastaId: firebase.firestore.FieldValue.delete()
      });

    await carregarItens();
    abrirPasta(pasta);

  } catch (error) {
    console.error(error);
    alert("Não foi possível retirar a peça da pasta.");
  }
}

/* APAGAR PASTA */

async function excluirPasta(pasta, excluirPecas) {
  const mensagem = excluirPecas
    ? `Deseja apagar a pasta "${pasta.nome}" e todas as peças dentro dela?`
    : `Deseja apagar somente a pasta "${pasta.nome}"? As peças ficarão soltas na página inicial.`;

  if (!confirm(mensagem)) return;

  try {
    const itemsRef = db.collection("users")
      .doc(userId)
      .collection("items");

    const snapshot = await itemsRef
      .where("pastaId", "==", pasta.id)
      .get();

    const operacoes = snapshot.docs.map(doc => {
      if (excluirPecas) {
        return doc.ref.delete();
      }

      return doc.ref.update({
        pastaId: firebase.firestore.FieldValue.delete()
      });
    });

    await Promise.all(operacoes);

    await db.collection("users")
      .doc(userId)
      .collection("pastas")
      .doc(pasta.id)
      .delete();

    await carregarItens();
    await carregarPastas();

    mostrarPagina("inicio");

    alert(
      excluirPecas
        ? "Pasta e peças apagadas!"
        : "Pasta apagada! As peças continuam salvas."
    );

  } catch (error) {
    console.error(error);
    alert("Não foi possível apagar a pasta. Confira sua conexão.");
  }
}

/* BAÚ DE LINHAS */

formLinha.addEventListener("submit", async e => {
  e.preventDefault();

  if (!userId) return;

  const nome = document.getElementById("nomeLinha").value.trim();
  const cor = document.getElementById("corLinha").value.trim();

  const quantidade = Number(
    document.getElementById("quantidadeLinha").value
  );

  try {
    await db.collection("users")
      .doc(userId)
      .collection("linhas")
      .add({
        nome,
        cor,
        quantidade,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    formLinha.reset();
    await carregarLinhas();

  } catch (error) {
    console.error(error);
    alert("Não foi possível salvar a linha.");
  }
});

/* SALVAR PEÇA */

form.addEventListener("submit", async e => {
  e.preventDefault();

  if (!userId) return;

  const arquivo = document.getElementById("image").files[0];
  const selecao = campoLinha.value;

  const linha = selecao === "Outra"
    ? campoOutraLinha.value.trim()
    : selecao;

  if (!arquivo || !linha) {
    alert("Preencha todos os campos.");
    return;
  }

  const cor = document.getElementById("cor").value.trim();
  const link = document.getElementById("link").value.trim();

  const leitor = new FileReader();

  leitor.onload = async () => {
    try {
      await db.collection("users")
        .doc(userId)
        .collection("items")
        .add({
          image: leitor.result,
          linha,
          cor,
          link,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

      form.reset();
      campoOutraLinha.style.display = "none";
      campoOutraLinha.required = false;

      await carregarItens();

      alert("Peça adicionada com sucesso!");

    } catch (error) {
      console.error(error);
      alert("Não foi possível salvar a peça.");
    }
  };

  leitor.onerror = () => {
    alert("Não foi possível carregar a imagem.");
  };

  leitor.readAsDataURL(arquivo);
});

/* SAIR */

function logout() {
  auth.signOut().then(() => {
    window.location.href = "login.html";
  });
}

/* MOSTRAR FORMULÁRIO DE PASTA */

function mostrarFormularioPasta() {
  const form = document.getElementById("formPasta");

  form.style.display =
    form.style.display === "none" ? "block" : "none";
}
