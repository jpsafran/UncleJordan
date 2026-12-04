import json
from pathlib import Path

source = Path('/Users/jordan/Downloads/family_tree-7.json')
out = Path('/Users/jordan/Desktop/Family Tree 2/family-tree/family_tree_complete.json')

with source.open() as f:
    data = json.load(f)

members = data['familyMembers']
relationships = data['relationships']

name_to_id = {m['name'].strip().lower(): m['id'] for m in members}


def canonical_name(name):
    aliases = {
        'lilian kiss/ heisler': 'Lilian Kiss/ Heisler',
        'lillian kiss (levine)': 'Lilian Kiss/ Heisler',
    }
    key = name.strip().lower()
    return aliases.get(key, name.strip())


def find_or_add(name, gender='', details='', birth='', death='', birth_place='', death_place=''):
    name = canonical_name(name)
    key = name.lower()
    if key in name_to_id:
        return name_to_id[key]
    member_id = max(m['id'] for m in members) + 1
    members.append({
        'id': member_id,
        'name': name,
        'birth': birth,
        'birthPlace': birth_place,
        'death': death,
        'deathPlace': death_place,
        'details': details,
        'image': '',
        'gender': gender,
        'x': 400,
        'y': 300,
    })
    name_to_id[key] = member_id
    return member_id


def add_relationship(first, second, relationship_type, details=None):
    first_id = first if isinstance(first, int) else find_or_add(first)
    second_id = second if isinstance(second, int) else find_or_add(second)
    if relationship_type == 'sibling' and first_id == second_id:
        return
    key = (first_id, second_id, relationship_type)
    existing = {(r['from'], r['to'], r['type']) for r in relationships}
    if key not in existing:
        relationship = {'from': first_id, 'to': second_id, 'type': relationship_type}
        if relationship_type == 'spouse':
            relationship['marriageDate'] = ''
        else:
            relationship['marriageDate'] = None
        relationships.append(relationship)


# Clear spouse pairs explicitly visible in the Safran family charts.
spouses = [
    ('Moses (Moshe) Safran', 'Sara Freuda Buritz', 'male', 'female'),
    ('Rosie Safran', 'Naftale Lifshutz', 'female', 'male'),
    ('Eisig Safran', 'Sossie (Sara) Lacher', 'male', 'female'),
    ('Gitel Pessie Safran', 'Abraham Jacob Scheps', 'female', 'male'),
    ('Solomon Safran', 'Sarah Safran', 'male', 'female'),
    ('Abraham Safran', 'Rebecca Safran', 'male', 'female'),
    ('Moses Scheps', 'Lea Scheps', 'male', 'female'),
]
for husband, wife, husband_gender, wife_gender in spouses:
    husband_id = find_or_add(husband, husband_gender, 'Added from the older Safran family charts.')
    wife_id = find_or_add(wife, wife_gender, 'Added from the older Safran family charts.')
    add_relationship(husband_id, wife_id, 'spouse')

# Clear extended Safran branches visible in the 2026-11-22 pedigree screenshots.
modern_couples = [
    ('Joe Safran', 'Debi Safran'),
    ('Zipora Safran', 'Yoel Lefkowitz'),
    ('Mickey Safran', 'Laly Safran'),
    ('Dan Safran', 'Eridth'),
    ('Daphna Safran', 'Haya'),
    ('Zev Safran', 'Zahava'),
    ('Ami Safran', 'Raya'),
    ('Yehuda Safran', 'Ruth'),
    ('Sig Safran', 'Jean Clough'),
    ('Eisig Safran', 'Hania Safran'),
    ('Maurice Safran', 'Yetta'),
    ('Isidore Safran', 'Ida Friedman'),
    ('Samuel Safran', 'Rose Safran'),
]
for first, second in modern_couples:
    first_id = find_or_add(first, details='Added from the extended Safran pedigree screenshots.')
    second_id = find_or_add(second, details='Added from the extended Safran pedigree screenshots.')
    add_relationship(first_id, second_id, 'spouse')

# Same-level contemporary and collateral Safran relatives with clear cards.
other_names = [
    ('Leslie Safran', 'male'), ('Joan Safran', 'female'), ('Sandy Safran', 'male'),
    ('Stephen Safran', 'male'), ('Sheri Safran', 'female'), ('Jimmy Safran', 'male'),
    ('Ronnie Goldberg', 'male'), ('Amy Goldberg', 'female'), ('Myron Goldberg', 'male'),
    ('Stuart Venook', 'male'), ('Barbara Venook', 'female'), ('Alan Venook', 'male'),
    ('Carrie Venook', 'female'), ('Raymond Venook', 'male'), ('Tina Venook', 'female'),
    ('Charles Venook', 'male'), ('Ross Venook', 'male'), ('Kent Venook', 'male'),
    ('Howard Shulman', 'male'), ('Chris Shulman', 'male'), ('Joshua Shulman', 'male'),
    ('Sarah Shulman', 'female'), ('Rose Safran', 'female'), ('Clara Safran', 'female'),
    ('Jean Safran', 'female'), ('Israel Safran', 'male'), ('Sam Safran', 'male'),
    ('Evelyn Safran', 'female'), ('Cila Safran', 'female'), ('Yudith Safran', 'female'),
    ('Rozia Safran', 'female'), ('Bertha Safran', 'female'), ('Sarah Safran', 'female'),
    ('Rosia Safran', 'female'), ('Leon Safran', 'male'), ('William Safran', 'male'),
    ('Carl Safran', 'male'), ('Sally Safran', 'female'), ('Yehuda Safran', 'male'),
    ('Meyer Safran', 'male'), ('Philip Safran', 'male'), ('Bina Safran', 'female'),
    ('Julius Guttesman', 'male'), ('Yehuda Guttesman', 'male'), ('Hertzl Guttesman', 'male'),
    ('Ray Safran', 'male'), ('Esther Meistrich', 'female'), ('Walter Safran', 'male'),
    ('Ruth Buncher', 'female'), ('Sheldon Safran', 'male'), ('Adele Rolfe', 'female'),
    ('Leonard Safran', 'male'), ('Ray Goldberg', 'male'), ('Ruth Wolf', 'female'),
    ('Charlotte Goldberg', 'female'), ('Herb Venook', 'male'), ('William Venook', 'male'),
    ('Edith Venook', 'female'), ('Zygmunt Venook', 'male'), ('Irving Venook', 'male'),
    ('Dorothy Venook', 'female'), ('Mildred Safran', 'female'), ('Clich Shulman', 'female'),
]
for name, gender in other_names:
    find_or_add(name, gender, 'Named in the extended pedigree/source screenshots; spouse or parent direction should be confirmed from the card connectors.')

# Calle/Pendleton branch cards from the screenshot set.
calle_couples = [
    ('Raul Calle', 'Barbara Echeverri'),
    ('John Calle', 'Donna Calle'),
    ('Forest Glenn Pendleton', 'Grace Powell'),
    ('Jack Glendon Pendleton', 'Adelia Jean Kovalick'),
]
for first, second in calle_couples:
    first_id = find_or_add(first, 'male', 'Added from the Calle/Pendleton pedigree screenshots.')
    second_id = find_or_add(second, 'female', 'Added from the Calle/Pendleton pedigree screenshots.')
    add_relationship(first_id, second_id, 'spouse')

# Clear direct children of the Calle/Pendleton couples.
raul_id = find_or_add('Raul Calle', 'male')
barbara_id = find_or_add('Barbara Echeverri', 'female')
for child in ('Nora Calle', 'Carlos Calle', 'Claudia Calle', 'Felipe Calle', 'Santiago Calle'):
    child_id = find_or_add(child, details='Added from the Calle family pedigree screenshots.')
    add_relationship(raul_id, child_id, 'parent')
    add_relationship(barbara_id, child_id, 'parent')

# Clear direct children of John/Donna.
john_id = find_or_add('John Calle', 'male')
donna_id = find_or_add('Donna Calle', 'female')
for child in ('Brooke Calle',):
    child_id = find_or_add(child, 'female')
    add_relationship(john_id, child_id, 'parent')
    add_relationship(donna_id, child_id, 'parent')

# Clear Pendleton children.
forest_id = find_or_add('Forest Glenn Pendleton', 'male')
grace_id = find_or_add('Grace Powell', 'female')
for child in ('Jack Glendon Pendleton', 'Jay Bryon Pendleton'):
    child_id = find_or_add(child, 'male')
    add_relationship(forest_id, child_id, 'parent')
    add_relationship(grace_id, child_id, 'parent')

# Older Landy, Wisotsky, Levine, and Ruslander names already visible in source records.
other_source_couples = [
    ('Charles Landy', 'Gussie Lapnitzky'),
    ('Gabriel Gabrelow', 'Lena Gabrelow'),
    ('Abraham Wisotsky', 'Anna Datlof'),
    ('Louis Datlovitzky', 'Sarah Chafetz'),
    ('Nathan Levine', 'Hannah Eisenberg'),
    ('Eugene Kiss', 'Yetta Bleier'),
    ('Dov Bear Bernard Landa', 'Rachel Raisa Ruslander (Landa)'),
    ('Ephraim Moshewitz', 'Michli Froimowa Moshewitz Ruslander'),
]
for first, second in other_source_couples:
    first_id = find_or_add(first, 'male', 'Added from the corresponding historical pedigree screenshot.')
    second_id = find_or_add(second, 'female', 'Added from the corresponding historical pedigree screenshot.')
    add_relationship(first_id, second_id, 'spouse')

# Normalize name variants and remove duplicate person records by exact aliases.
# Coordinates are left for the app sorter; this file must be sorted once after import.
for index, member in enumerate(members):
    member.setdefault('birthPlace', '')
    member.setdefault('deathPlace', '')
    member.setdefault('details', member.get('details') or '')
    member.setdefault('image', '')
    member.setdefault('gender', member.get('gender') or '')
    member.setdefault('x', 400)
    member.setdefault('y', 300)

# Remove duplicate parent/sibling edges and invalid spouse self-links.
seen = set()
clean_relationships = []
for relationship in relationships:
    first = relationship['from']
    second = relationship['to']
    if first == second:
        continue
    relationship_type = relationship['type']
    key = (first, second, relationship_type)
    if key in seen:
        continue
    seen.add(key)
    clean_relationships.append(relationship)
relationships = clean_relationships

output = {'familyMembers': members, 'relationships': relationships}
with out.open('w') as f:
    json.dump(output, f, indent=2)

print(json.dumps({'output': str(out), 'members': len(members), 'relationships': len(relationships)}, indent=2))
