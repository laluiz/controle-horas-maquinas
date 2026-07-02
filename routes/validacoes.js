// ─── MIDDLEWARE DE VALIDAÇÃO CENTRAL ─────────────────────────

function validarCampos(campos) {
  return (req, res, next) => {
    const erros = [];
    campos.forEach(({ campo, label, obrigatorio, tipo, min, max, minLen, maxLen }) => {
      const valor = req.body[campo];
      const vazio = valor === undefined || valor === null || valor === '';

      if (obrigatorio && vazio) {
        erros.push(`${label} é obrigatório.`);
        return;
      }
      if (vazio) return; // opcional e vazio — ok

      if (tipo === 'numero') {
        const n = parseFloat(valor);
        if (isNaN(n))         erros.push(`${label} deve ser um número válido.`);
        else if (min !== undefined && n < min) erros.push(`${label} deve ser no mínimo ${min}.`);
        else if (max !== undefined && n > max) erros.push(`${label} deve ser no máximo ${max}.`);
      }

      if (tipo === 'texto' || !tipo) {
        const s = String(valor).trim();
        if (minLen && s.length < minLen) erros.push(`${label} deve ter no mínimo ${minLen} caracteres.`);
        if (maxLen && s.length > maxLen) erros.push(`${label} deve ter no máximo ${maxLen} caracteres.`);
      }

      if (tipo === 'data') {
        const d = new Date(valor);
        if (isNaN(d.getTime())) erros.push(`${label} com data inválida.`);
      }
    });

    if (erros.length > 0)
      return res.status(400).json({ error: erros[0], erros });

    next();
  };
}

// Regras por rota
const regras = {
  maquina: [
    { campo: 'codigo',         label: 'Código',       obrigatorio: true,  tipo: 'texto',  minLen: 1, maxLen: 20 },
    { campo: 'nome',           label: 'Nome',         obrigatorio: true,  tipo: 'texto',  minLen: 3, maxLen: 100 },
    { campo: 'horimetro_atual',label: 'Horímetro',    obrigatorio: true,  tipo: 'numero', min: 0, max: 999999 },
    { campo: 'intervalo_manut',label: 'Intervalo',    obrigatorio: true,  tipo: 'numero', min: 1, max: 99999 },
    { campo: 'ano',            label: 'Ano',          obrigatorio: false, tipo: 'numero', min: 1900, max: new Date().getFullYear() + 1 },
  ],
  lancamento: [
    { campo: 'maquina_id',      label: 'Máquina',          obrigatorio: true,  tipo: 'numero', min: 1 },
    { campo: 'operador_id',     label: 'Operador',         obrigatorio: true,  tipo: 'numero', min: 1 },
    { campo: 'data',            label: 'Data',             obrigatorio: true,  tipo: 'data' },
    { campo: 'horimetro_inicio',label: 'Horímetro início', obrigatorio: true,  tipo: 'numero', min: 0 },
    { campo: 'horimetro_fim',   label: 'Horímetro fim',    obrigatorio: true,  tipo: 'numero', min: 0 },
    { campo: 'valor_hora',      label: 'Valor/hora',       obrigatorio: false, tipo: 'numero', min: 0, max: 99999 },
  ],
  abastecimento: [
    { campo: 'maquina_id',  label: 'Máquina', obrigatorio: true,  tipo: 'numero', min: 1 },
    { campo: 'data',        label: 'Data',    obrigatorio: true,  tipo: 'data' },
    { campo: 'litros',      label: 'Litros',  obrigatorio: true,  tipo: 'numero', min: 0.01, max: 2000 },
    { campo: 'valor_litro', label: 'R$/Litro',obrigatorio: false, tipo: 'numero', min: 1, max: 50 },
    { campo: 'horimetro',   label: 'Horímetro', obrigatorio: false, tipo: 'numero', min: 0 },
  ],
  manutencao: [
    { campo: 'maquina_id', label: 'Máquina',    obrigatorio: true,  tipo: 'numero', min: 1 },
    { campo: 'data',       label: 'Data',       obrigatorio: true,  tipo: 'data' },
    { campo: 'horimetro',  label: 'Horímetro',  obrigatorio: true,  tipo: 'numero', min: 0 },
    { campo: 'descricao',  label: 'Descrição',  obrigatorio: true,  tipo: 'texto',  minLen: 5, maxLen: 1000 },
    { campo: 'custo',      label: 'Custo',      obrigatorio: false, tipo: 'numero', min: 0, max: 9999999 },
    { campo: 'proxima_manut_horas', label: 'Próxima manutenção', obrigatorio: false, tipo: 'numero', min: 0 },
  ],
  operador: [
    { campo: 'nome',     label: 'Nome',      obrigatorio: true,  tipo: 'texto', minLen: 3, maxLen: 100 },
    { campo: 'matricula',label: 'Matrícula', obrigatorio: false, tipo: 'texto', maxLen: 30 },
    { campo: 'telefone', label: 'Telefone',  obrigatorio: false, tipo: 'texto', maxLen: 20 },
  ],
  preco: [
    { campo: 'maquina_id',     label: 'Máquina',          obrigatorio: true,  tipo: 'numero', min: 1 },
    { campo: 'tipo_atividade', label: 'Tipo de atividade',obrigatorio: true },
    { campo: 'valor_hora',     label: 'Valor/hora',       obrigatorio: true,  tipo: 'numero', min: 0.01, max: 99999 },
  ],
};

module.exports = { validarCampos, regras };