"""Stage restored KB vectors without changing the live collection or PostgreSQL.

Run inside the AI container. The default is read-only; --index sends the stored
texts to the configured embedding provider and creates a new Qdrant collection.
It deliberately does not enable that collection for live search.
"""
import argparse
import asyncio
import hashlib
import json
import uuid
from collections import Counter

from src.models.config import settings
from src.models.services.ai_service import ai_service
from src.models.services.database import close_db, db_service, init_db
from src.models.services.qdrant_client import init_qdrant, qdrant_service, normalize_point_id

BATCH = 32
QUERY = """SELECT document_id, chunk_index, content, page_number, access
           FROM kb_chunks ORDER BY document_id, chunk_index"""


def fingerprint(rows):
    digest = hashlib.sha256()
    for row in rows:
        digest.update(json.dumps(dict(row), ensure_ascii=False, sort_keys=True,
                                 separators=(',', ':'), default=str).encode('utf-8'))
        digest.update(b'\n')
    return digest.hexdigest()


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--index', action='store_true')
    args = parser.parse_args()
    await init_db()
    try:
        rows = await db_service.fetch_all(QUERY)
        if not rows or any(not r['content'] or not r['content'].strip() or
                           r['access'] not in ('public', 'staff') for r in rows):
            raise RuntimeError('База пуста или содержит пустые фрагменты / неизвестные уровни доступа')
        keys = [(str(r['document_id']), int(r['chunk_index'])) for r in rows]
        if len(set(keys)) != len(keys):
            raise RuntimeError('Обнаружены повторяющиеся ключи фрагментов')
        original_hash = fingerprint(rows)
        print('Фрагментов:', len(rows), 'документов:', len({k[0] for k in keys}), flush=True)
        print('Уровни доступа:', dict(Counter(r['access'] for r in rows)), flush=True)
        print('Символов:', sum(len(r['content']) for r in rows), flush=True)
        print('Модель:', settings.default_embedding_model, 'размерность:', settings.vector_dimension, flush=True)
        if not args.index:
            print('Проверочный режим: данные не передавались и коллекции не создавались.', flush=True)
            return
        if settings.run_job_worker:
            raise RuntimeError('Обработчик задач должен быть выключен')
        init_qdrant()
        client = qdrant_service.client
        collections = {c.name for c in client.get_collections().collections}
        aliases = {a.alias_name for a in client.get_aliases().aliases}
        if 'pdf_chunks' in collections or 'pdf_chunks' in aliases:
            raise RuntimeError('pdf_chunks уже существует: автоматическое восстановление остановлено')
        stage = 'pdf_chunks_restore_' + uuid.uuid4().hex[:12]
        qdrant_service.create_collection(stage, settings.vector_dimension)
        print('Создана отдельная коллекция:', stage, flush=True)
        print('Фрагменты передаются настроенному провайдеру эмбеддингов.', flush=True)
        for start in range(0, len(rows), BATCH):
            batch = rows[start:start + BATCH]
            vectors = await ai_service.generate_embeddings([r['content'] for r in batch])
            points = []
            for row, vector in zip(batch, vectors):
                document_id = str(row['document_id'])
                points.append({'id': f"{document_id}_chunk_{row['chunk_index']}",
                               'vector': vector,
                               'payload': {'document_id': document_id,
                                           'chunk_index': row['chunk_index'],
                                           'content': row['content'],
                                           'char_count': len(row['content']),
                                           'page_number': row['page_number'],
                                           'access': row['access'], 'type': 'pdf_chunk'}})
            qdrant_service.upsert_points(stage, points)
            print('Загружено:', start + len(batch), '/', len(rows), flush=True)
        expected = {normalize_point_id(f"{r['document_id']}_chunk_{r['chunk_index']}"):
                    (str(r['document_id']), r['chunk_index'], r['access'], r['content'], r['page_number'])
                    for r in rows}
        found = {}
        offset = None
        while True:
            page, offset = client.scroll(collection_name=stage, limit=256, offset=offset,
                                         with_payload=True, with_vectors=False)
            for point in page:
                p = point.payload or {}
                found[str(point.id)] = (str(p.get('document_id')), p.get('chunk_index'),
                                        p.get('access'), p.get('content'), p.get('page_number'))
            if offset is None:
                break
        if found != expected:
            raise RuntimeError('Проверка точек и прав доступа не прошла')
        if fingerprint(await db_service.fetch_all(QUERY)) != original_hash:
            raise RuntimeError('Исходные фрагменты изменились во время индексации')
        print('ПРОВЕРЕНО:', len(found), 'фрагментов; содержимое и права совпадают.', flush=True)
        print('Коллекция', stage, 'подготовлена, но ещё не подключена к поиску.', flush=True)
    finally:
        await close_db()


if __name__ == '__main__':
    asyncio.run(main())
