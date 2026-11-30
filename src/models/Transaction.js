const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Transaction = sequelize.define('Transaction', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'Users',
      key: 'id'
    }
  },
  // Foyer : income / expense    |    Business : sale / purchase
  type: {
    type: DataTypes.ENUM('income', 'expense', 'sale', 'purchase'),
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    // Postgres renvoie les DECIMAL en texte ("10000.00") : on renvoie un vrai nombre,
    // sinon les additions du front deviennent des concaténations de texte.
    get() {
      const v = this.getDataValue('amount');
      return v === null || v === undefined ? v : parseFloat(v);
    }
  },
  description: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: ''
  },
  date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  paymentType: {
    type: DataTypes.ENUM('comptant', 'credit', 'acompte')
  },
  // Identifiant d'un produit de la table Produit (pas de clé étrangère : l'ancienne table Products n'est plus utilisée)
  productId: {
    type: DataTypes.UUID
  },
  productName: {
    type: DataTypes.STRING
  },
  productQuantity: {
    type: DataTypes.INTEGER
  },
  // Champs envoyés par l'application et qui étaient ignorés jusqu'ici
  category: { type: DataTypes.STRING },
  userName: { type: DataTypes.STRING },
  clientName: { type: DataTypes.STRING },
  clientPhone: { type: DataTypes.STRING },
  providerName: { type: DataTypes.STRING },
  status: { type: DataTypes.STRING },
  attachmentUrl: { type: DataTypes.STRING }
});

module.exports = Transaction;