import axios from 'axios';
import logger from '../utils/logger.js';

/**
 * OANDA Broker Integration
 * Connects to OANDA REST API for forex trading
 */
export class OandaBroker {
  constructor(config) {
    this.config = config.broker.oanda;
    this.baseUrl = this.config.apiUrl;
    this.accountId = this.config.accountId;
    this.apiKey = this.config.apiKey;

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    logger.info('OANDA Broker initialized');
  }

  /**
   * Get account information
   */
  async getAccount() {
    try {
      const response = await this.client.get(`/v3/accounts/${this.accountId}`);
      return response.data.account;
    } catch (error) {
      logger.error('Error getting account:', error.message);
      throw error;
    }
  }

  /**
   * Get account balance
   */
  async getBalance() {
    try {
      const account = await this.getAccount();
      return {
        balance: parseFloat(account.balance),
        unrealizedPL: parseFloat(account.unrealizedPL),
        marginUsed: parseFloat(account.marginUsed),
        marginAvailable: parseFloat(account.marginAvailable)
      };
    } catch (error) {
      logger.error('Error getting balance:', error.message);
      throw error;
    }
  }

  /**
   * Get historical candles
   */
  async getCandles(instrument, count = 500, granularity = 'H1') {
    try {
      const response = await this.client.get(`/v3/instruments/${instrument}/candles`, {
        params: {
          count,
          granularity,
          price: 'M' // Mid price
        }
      });

      const candles = response.data.candles.map(candle => ({
        time: new Date(candle.time),
        open: parseFloat(candle.mid.o),
        high: parseFloat(candle.mid.h),
        low: parseFloat(candle.mid.l),
        close: parseFloat(candle.mid.c),
        volume: candle.volume
      }));

      return candles;
    } catch (error) {
      logger.error(`Error getting candles for ${instrument}:`, error.message);
      throw error;
    }
  }

  /**
   * Get current price
   */
  async getCurrentPrice(instrument) {
    try {
      const response = await this.client.get(`/v3/accounts/${this.accountId}/pricing`, {
        params: {
          instruments: instrument
        }
      });

      const price = response.data.prices[0];
      return {
        instrument: price.instrument,
        bid: parseFloat(price.bids[0].price),
        ask: parseFloat(price.asks[0].price),
        spread: parseFloat(price.asks[0].price) - parseFloat(price.bids[0].price),
        time: new Date(price.time)
      };
    } catch (error) {
      logger.error(`Error getting price for ${instrument}:`, error.message);
      throw error;
    }
  }

  /**
   * Place market order
   */
  async placeOrder(instrument, units, type = 'MARKET', stopLoss = null, takeProfit = null) {
    try {
      const orderRequest = {
        order: {
          instrument,
          units: units.toString(),
          type,
          timeInForce: 'FOK', // Fill or Kill
          positionFill: 'DEFAULT'
        }
      };

      // Add stop loss if provided
      if (stopLoss) {
        orderRequest.order.stopLossOnFill = {
          price: stopLoss.toFixed(5)
        };
      }

      // Add take profit if provided
      if (takeProfit) {
        orderRequest.order.takeProfitOnFill = {
          price: takeProfit.toFixed(5)
        };
      }

      logger.info(`Placing order: ${type} ${units} ${instrument}`);

      const response = await this.client.post(
        `/v3/accounts/${this.accountId}/orders`,
        orderRequest
      );

      logger.info(`Order placed successfully: ${response.data.orderFillTransaction.id}`);

      return {
        orderId: response.data.orderFillTransaction.id,
        instrument,
        units,
        price: parseFloat(response.data.orderFillTransaction.price),
        time: new Date(response.data.orderFillTransaction.time)
      };
    } catch (error) {
      logger.error('Error placing order:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get open positions
   */
  async getPositions() {
    try {
      const response = await this.client.get(`/v3/accounts/${this.accountId}/positions`);

      const positions = response.data.positions
        .filter(pos => pos.long.units !== '0' || pos.short.units !== '0')
        .map(pos => {
          const isLong = pos.long.units !== '0';
          const units = isLong ? parseFloat(pos.long.units) : parseFloat(pos.short.units);
          const averagePrice = isLong
            ? parseFloat(pos.long.averagePrice)
            : parseFloat(pos.short.averagePrice);
          const unrealizedPL = isLong
            ? parseFloat(pos.long.unrealizedPL)
            : parseFloat(pos.short.unrealizedPL);

          return {
            instrument: pos.instrument,
            type: isLong ? 'buy' : 'sell',
            units: Math.abs(units),
            averagePrice,
            unrealizedPL,
            marginUsed: parseFloat(pos.marginUsed)
          };
        });

      return positions;
    } catch (error) {
      logger.error('Error getting positions:', error.message);
      throw error;
    }
  }

  /**
   * Close position
   */
  async closePosition(instrument, longUnits = null, shortUnits = null) {
    try {
      const closeRequest = {};

      if (longUnits) {
        closeRequest.longUnits = longUnits === 'ALL' ? 'ALL' : longUnits.toString();
      }

      if (shortUnits) {
        closeRequest.shortUnits = shortUnits === 'ALL' ? 'ALL' : shortUnits.toString();
      }

      logger.info(`Closing position: ${instrument}`);

      const response = await this.client.put(
        `/v3/accounts/${this.accountId}/positions/${instrument}/close`,
        closeRequest
      );

      logger.info(`Position closed successfully`);

      return {
        instrument,
        longOrderFillTransaction: response.data.longOrderFillTransaction,
        shortOrderFillTransaction: response.data.shortOrderFillTransaction
      };
    } catch (error) {
      logger.error('Error closing position:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get open trades
   */
  async getTrades() {
    try {
      const response = await this.client.get(`/v3/accounts/${this.accountId}/openTrades`);

      const trades = response.data.trades.map(trade => ({
        tradeId: trade.id,
        instrument: trade.instrument,
        price: parseFloat(trade.price),
        openTime: new Date(trade.openTime),
        currentUnits: parseFloat(trade.currentUnits),
        unrealizedPL: parseFloat(trade.unrealizedPL),
        stopLoss: trade.stopLossOrder ? parseFloat(trade.stopLossOrder.price) : null,
        takeProfit: trade.takeProfitOrder ? parseFloat(trade.takeProfitOrder.price) : null
      }));

      return trades;
    } catch (error) {
      logger.error('Error getting trades:', error.message);
      throw error;
    }
  }

  /**
   * Close specific trade
   */
  async closeTrade(tradeId) {
    try {
      logger.info(`Closing trade: ${tradeId}`);

      const response = await this.client.put(
        `/v3/accounts/${this.accountId}/trades/${tradeId}/close`
      );

      logger.info(`Trade closed successfully`);

      return {
        tradeId,
        orderFillTransaction: response.data.orderFillTransaction
      };
    } catch (error) {
      logger.error('Error closing trade:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Modify trade (update stop loss / take profit)
   */
  async modifyTrade(tradeId, stopLoss = null, takeProfit = null) {
    try {
      const modifyRequest = {};

      if (stopLoss) {
        modifyRequest.stopLoss = {
          price: stopLoss.toFixed(5)
        };
      }

      if (takeProfit) {
        modifyRequest.takeProfit = {
          price: takeProfit.toFixed(5)
        };
      }

      const response = await this.client.put(
        `/v3/accounts/${this.accountId}/trades/${tradeId}/orders`,
        modifyRequest
      );

      logger.info(`Trade modified: ${tradeId}`);

      return response.data;
    } catch (error) {
      logger.error('Error modifying trade:', error.response?.data || error.message);
      throw error;
    }
  }
}

export default OandaBroker;
