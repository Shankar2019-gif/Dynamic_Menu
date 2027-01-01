import {
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { docClient } from '../config/dynamodb.js';

/** Execute a DynamoDB QueryCommand across all pages using LastEvaluatedKey. */
export async function queryAllPages(params) {
  const items = [];
  let exclusiveStartKey;

  do {
    const response = await docClient.send(
      new QueryCommand({
        ...params,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );
    if (response.Items) {
      items.push(...response.Items);
    }
    exclusiveStartKey = response.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items;
}

/** Execute a DynamoDB ScanCommand across all pages using LastEvaluatedKey. */
export async function scanAllPages(params) {
  const items = [];
  let exclusiveStartKey;

  do {
    const response = await docClient.send(
      new ScanCommand({
        ...params,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );
    if (response.Items) {
      items.push(...response.Items);
    }
    exclusiveStartKey = response.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items;
}

/** Commit DynamoDB TransactWriteCommand batches respecting the 100-item limit. */
export async function runTransactWriteInChunks(transactItems) {
  const MAX_ITEMS = 100;
  for (let i = 0; i < transactItems.length; i += MAX_ITEMS) {
    const chunk = transactItems.slice(i, i + MAX_ITEMS);
    if (chunk.length === 0) continue;
    await docClient.send(
      new TransactWriteCommand({
        TransactItems: chunk,
      })
    );
  }
}
