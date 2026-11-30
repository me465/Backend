const { Op } = require('sequelize');
const Transaction = require('../models/Transaction');
const User = require('../models/User');

// Séparation des deux packs :
//   Foyer    => income, expense
//   Business => sale, purchase
const FOYER_TYPES = ['income', 'expense'];
const BUSINESS_TYPES = ['sale', 'purchase'];
const ALL_TYPES = [...FOYER_TYPES, ...BUSINESS_TYPES];
const PAYMENT_TYPES = ['comptant', 'credit', 'acompte'];
const TEXT_FIELDS = [
  'description', 'category', 'userName', 'clientName', 'clientPhone',
  'providerName', 'status', 'attachmentUrl', 'productName'
];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const roleOf = (user) => (user.role || '').toUpperCase();

// Le propriétaire/manager voit ses propres lignes et celles de ses vendeurs
const getBusinessUserIds = async (user) => {
  const role = roleOf(user);
  if (role === 'OWNER' || role === 'MANAGER') {
    const sellers = await User.findAll({ where: { managerId: user.id }, attributes: ['id'] });
    return [user.id, ...sellers.map((s) => s.id)];
  }
  return [user.id];
};

// Ne garde que les champs autorisés (jamais userId, id, etc. venant du client)
const buildData = (body, isCreate) => {
  const data = {};
  if (body.type !== undefined) data.type = body.type;
  if (body.amount !== undefined) data.amount = Number(body.amount);
  if (PAYMENT_TYPES.includes(body.paymentType)) data.paymentType = body.paymentType;
  if (typeof body.productId === 'string' && UUID_RE.test(body.productId)) data.productId = body.productId;
  if (body.productQuantity !== undefined && body.productQuantity !== null && body.productQuantity !== '') {
    const q = parseInt(body.productQuantity, 10);
    if (Number.isFinite(q)) data.productQuantity = q;
  }
  for (const f of TEXT_FIELDS) {
    if (body[f] !== undefined && body[f] !== null) data[f] = String(body[f]).slice(0, 255);
  }
  if (isCreate && data.description === undefined) data.description = '';
  return data;
};

const validate = (data, user, isCreate) => {
  if (isCreate || data.type !== undefined) {
    if (!ALL_TYPES.includes(data.type)) return { status: 400, message: 'Type de transaction invalide' };
  }
  if (isCreate || data.amount !== undefined) {
    if (!Number.isFinite(data.amount) || data.amount <= 0) return { status: 400, message: 'Montant invalide' };
  }
  const role = roleOf(user);
  if (data.type && BUSINESS_TYPES.includes(data.type) && role === 'FOYER') {
    return { status: 403, message: 'Le pack Business est requis pour enregistrer des ventes ou des achats' };
  }
  if (role === 'VENDEUR' && data.type && data.type !== 'sale') {
    return { status: 403, message: 'Un vendeur peut uniquement enregistrer des ventes' };
  }
  return null;
};

exports.getTransactions = async (req, res) => {
  try {
    const role = roleOf(req.user);
    const space = String(req.query.space || '').toLowerCase();

    let types = null;
    if (space === 'foyer') types = FOYER_TYPES;
    else if (space === 'business') types = BUSINESS_TYPES;
    if (role === 'VENDEUR') types = BUSINESS_TYPES;

    // Les données du Foyer sont personnelles : jamais partagées avec les vendeurs
    const userIds = types === FOYER_TYPES ? [req.user.id] : await getBusinessUserIds(req.user);

    const where = { userId: { [Op.in]: userIds } };
    if (types) where.type = { [Op.in]: types };

    const transactions = await Transaction.findAll({ where, order: [['date', 'DESC']] });
    res.json(transactions);
  } catch (error) {
    console.error('[transactions] liste:', error.message);
    res.status(500).json({ message: 'Erreur lors de la récupération des transactions' });
  }
};

exports.addTransaction = async (req, res) => {
  try {
    const data = buildData(req.body || {}, true);
    const problem = validate(data, req.user, true);
    if (problem) return res.status(problem.status).json({ message: problem.message });

    const transaction = await Transaction.create({ ...data, userId: req.user.id });
    res.status(201).json(transaction);
  } catch (error) {
    console.error('[transactions] ajout:', error.message);
    res.status(400).json({ message: "Impossible d'enregistrer la transaction" });
  }
};

exports.updateTransaction = async (req, res) => {
  try {
    if (roleOf(req.user) === 'VENDEUR') {
      return res.status(403).json({ message: 'Seul le manager peut modifier les transactions' });
    }
    const userIds = await getBusinessUserIds(req.user);
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, userId: { [Op.in]: userIds } }
    });
    if (!transaction) return res.status(404).json({ message: 'Transaction introuvable' });

    const data = buildData(req.body || {}, false);
    const problem = validate(data, req.user, false);
    if (problem) return res.status(problem.status).json({ message: problem.message });

    await transaction.update(data);
    res.json(transaction);
  } catch (error) {
    console.error('[transactions] modification:', error.message);
    res.status(400).json({ message: 'Impossible de modifier la transaction' });
  }
};

exports.deleteTransaction = async (req, res) => {
  try {
    if (roleOf(req.user) === 'VENDEUR') {
      return res.status(403).json({ message: 'Seul le manager peut supprimer les transactions' });
    }
    const userIds = await getBusinessUserIds(req.user);
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, userId: { [Op.in]: userIds } }
    });
    if (!transaction) return res.status(404).json({ message: 'Transaction introuvable' });

    await transaction.destroy();
    res.json({ message: 'Transaction supprimée' });
  } catch (error) {
    console.error('[transactions] suppression:', error.message);
    res.status(500).json({ message: 'Impossible de supprimer la transaction' });
  }
};