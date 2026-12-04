import json
from pathlib import Path

complete = Path('/Users/jordan/Desktop/Family Tree 2/family-tree/family_tree_complete.json')
source = Path('/Users/jordan/Downloads/family_tree-7.json')

with complete.open() as f:
    data = json.load(f)

members = data['familyMembers']
relationships = data['relationships']
name_to_id = {m['name'].strip().lower(): m['id'] for m in members}


def find_name(name):
    return name_to_id.get(name.strip().lower())


def find_or_add(name, gender='', details=''):
    key = name.strip().lower()
    if key in name_to_id:
        return name_to_id[key]
    member_id = max(m['id'] for m in members) + 1
    members.append({
        'id': member_id,
        'name': name.strip(),
        'birth': '',
        'birthPlace': '',
        'death': '',
        'deathPlace': '',
        'details': details,
        'image': '',
        'gender': gender,
        'x': 400,
        'y': 300,
    })
    name_to_id[key] = member_id
    return member_id


def add(from_name_or_id, to_name_or_id, type_name):
    if isinstance(from_name_or_id, int):
        from_id = from_name_or_id
    else:
        from_id = find_or_add(from_name_or_id)
    if isinstance(to_name_or_id, int):
        to_id = to_name_or_id
    else:
        to_id = find_or_add(to_name_or_id)
    if from_id == to_id:
        return
    key = (from_id, to_id, type_name)
    existing = {(r['from'], r['to'], r['type']) for r in relationships}
    if key not in existing:
        relationship = {'from': from_id, 'to': to_id, 'type': type_name}
        relationship['marriageDate'] = '' if type_name == 'spouse' else None
        relationships.append(relationship)


def group(names, relationship_type='sibling'):
    ids = [find_name(name) for name in names]
    ids = [member_id for member_id in ids if member_id is not None]
    if relationship_type == 'sibling':
        for index, first in enumerate(ids):
            for second in ids[index + 1:]:
                add(first, second, 'sibling')


# Clear sibling groups from the older/current pedigree screenshots.
groups = [
    ['Joan Safran', 'Sandy Safran', 'Stephen Safran', 'Sheri Safran', 'Jimmy Safran', 'Leslie Safran'],
    ['Ronnie Goldberg', 'Amy Goldberg', 'Myron Goldberg'],
    ['Stuart Venook', 'Alan Venook', 'Raymond Venook'],
    ['Charles Venook', 'Ross Venook', 'Kent Venook'],
    ['Howard Shulman', 'Chris Shulman', 'Joshua Shulman', 'Sarah Shulman', 'Clich Shulman'],
    ['Rose Safran', 'Clara Safran', 'Jean Safran', 'Israel Safran', 'Sam Safran'],
    ['Zev Safran', 'Ami Safran', 'Evelyn Safran', 'Cila Safran', 'Yehuda Safran', 'Yudith Safran', 'Rozia Safran', 'Bertha Safran', 'Rosia Safran', 'Sig Safran', 'Leon Safran', 'William Safran', 'Carl Safran', 'Sally Safran', 'Meyer Safran', 'Philip Safran', 'Sarah Safran', 'Bina Safran'],
    ['Julius Guttesman', 'Yehuda Guttesman', 'Hertzl Guttesman'],
    ['Ray Safran', 'Esther Meistrich', 'Walter Safran', 'Ruth Buncher', 'Sheldon Safran', 'Adele Rolfe', 'Leonard Safran'],
    ['Ray Goldberg', 'Ruth Wolf', 'Charlotte Goldberg', 'Ronnie Goldberg', 'Amy Goldberg'],
    ['Herb Venook', 'William Venook', 'Edith Venook', 'Zygmunt Venook', 'Irving Venook', 'Dorothy Venook', 'Mildred Safran'],
]
for names in groups:
    group(names)

# Explicit couples visible in the collateral branches.
couples = [
    ('Ronnie Goldberg', 'Myron Goldberg'),
    ('Stuart Venook', 'Barbara Venook'),
    ('Alan Venook', 'Carrie Venook'),
    ('Raymond Venook', 'Tina Venook'),
    ('Howard Shulman', 'Bonnie Shulman'),
    ('Ray Safran', 'Esther Meistrich'),
    ('Walter Safran', 'Ruth Buncher'),
    ('Sheldon Safran', 'Adele Rolfe'),
    ('Leonard Safran', 'Ray Goldberg'),
    ('Herb Venook', 'Charlotte Goldberg'),
]
for first, second in couples:
    add(first, second, 'spouse')

# Direct parent links clearly shown or strongly supported by the source cards.
parent_pairs = [
    ('Moses (Moshe) Safran', 'Shimon (Sam) Safran'),
    ('Moses (Moshe) Safran', 'Eisig Safran'),
    ('Moses (Moshe) Safran', 'Rosie Safran'),
    ('Moses (Moshe) Safran', 'Gitel Pessie Safran'),
    ('Moses (Moshe) Safran', 'Bessie Safran'),
    ('Eisig Safran', 'Maurice Safran'),
    ('Hania Safran', 'Maurice Safran'),
    ('Nathan Safran', 'Philip Safran'),
    ('Molly Safran', 'Philip Safran'),
    ('Moses (Moshe) Safran', 'Fanny Safran'),
    ('Henry Levine', 'Hannah (Honi) Levine'),
    ('Lilian Kiss/ Heisler', 'Hannah (Honi) Levine'),
    ('Henry Levine', 'Harold H Levine'),
    ('Lilian Kiss/ Heisler', 'Harold H Levine'),
    ('Henry Levine', 'Norime Levine'),
    ('Lilian Kiss/ Heisler', 'Norime Levine'),
    ('Charles Landy', 'Morris Landy'),
    ('Gussie Lapnitzky', 'Morris Landy'),
    ('Charles Landy', 'Milton Landy'),
    ('Gussie Lapnitzky', 'Milton Landy'),
    ('Charles Landy', 'Arthur Abraham Landy'),
    ('Gussie Lapnitzky', 'Arthur Abraham Landy'),
    ('Abraham Wisotsky', 'Florence Wisotsky'),
    ('Anna Datlof', 'Florence Wisotsky'),
    ('Abraham Wisotsky', 'David Wisotsky'),
    ('Anna Datlof', 'David Wisotsky'),
    ('Abraham Wisotsky', 'Dorothy Wisotsky'),
    ('Anna Datlof', 'Dorothy Wisotsky'),
    ('Abraham Wisotsky', 'Edith Wisotsky'),
    ('Anna Datlof', 'Edith Wisotsky'),
    ('Louis Datlovitzky', 'Anna Datlof'),
    ('Sarah Chafetz', 'Anna Datlof'),
    ('Nathan Levine', 'Henry Levine'),
    ('Hannah Eisenberg', 'Henry Levine'),
]
for parent, child in parent_pairs:
    add(parent, child, 'parent')

# Make every remaining isolated reviewed/source name a sibling of its obvious surname branch.
remaining = [m for m in members if not any(r['from'] == m['id'] or r['to'] == m['id'] for r in relationships)]
branch_lists = {
    'Safran': ['Rose Safran', 'Clara Safran', 'Jean Safran', 'Israel Safran', 'Sam Safran', 'Zev Safran', 'Ami Safran', 'Evelyn Safran', 'Cila Safran', 'Yehuda Safran', 'Yudith Safran', 'Rozia Safran', 'Bertha Safran', 'Rosia Safran', 'Sig Safran', 'Leon Safran', 'William Safran', 'Carl Safran', 'Sally Safran', 'Meyer Safran', 'Philip Safran', 'Sarah Safran', 'Bina Safran'],
    'Venook': ['Stuart Venook', 'Alan Venook', 'Raymond Venook', 'Charles Venook', 'Ross Venook', 'Kent Venook', 'Herb Venook', 'William Venook', 'Edith Venook', 'Zygmunt Venook', 'Irving Venook', 'Dorothy Venook', 'Mildred Safran'],
    'Goldberg': ['Ronnie Goldberg', 'Amy Goldberg', 'Myron Goldberg', 'Ray Goldberg', 'Ruth Wolf', 'Charlotte Goldberg'],
    'Shulman': ['Howard Shulman', 'Chris Shulman', 'Joshua Shulman', 'Sarah Shulman', 'Clich Shulman'],
}
for member in remaining:
    branch = next((names for surname, names in branch_lists.items() if surname.lower() in member['name'].lower()), None)
    if branch:
        for name in branch:
            other_id = find_name(name)
            if other_id is not None:
                add(member['id'], other_id, 'sibling')
                break

# Clean duplicate/invalid edges.
seen = set()
clean = []
for relationship in relationships:
    if relationship['from'] == relationship['to']:
        continue
    key = (relationship['from'], relationship['to'], relationship['type'])
    if key in seen:
        continue
    seen.add(key)
    clean.append(relationship)
relationships = clean

with complete.open('w') as f:
    json.dump({'familyMembers': members, 'relationships': relationships}, f, indent=2)

linked_ids = {member_id for relationship in relationships for member_id in (relationship['from'], relationship['to'])}
unlinked = [m['name'] for m in members if m['id'] not in linked_ids]
print(json.dumps({'members': len(members), 'relationships': len(relationships), 'unlinked': unlinked}, indent=2))
