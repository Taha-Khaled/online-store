namespace Store.Domain.Entities;

public class Category
{
    public Category(string name, string slug, int? parentCategoryId)
    {
        Name = name;
        Slug = slug;
        ParentCategoryId = parentCategoryId;
    }

    public int Id { get; private set; }
    public string Name { get; private set; }
    public string Slug { get; private set; }
    public int? ParentCategoryId { get; private set; }

    public Category? ParentCategory { get; private set; }
    public ICollection<Category> ChildCategories { get; private set; } = new List<Category>();

    /// <summary>
    /// A new top-level category (no parent) or a child of a top-level category: one level of
    /// nesting only (data-model.md "Changed: Category").
    /// </summary>
    public static Category Create(string name, string slug, Category? parent)
    {
        EnsureNotBlank(name, "name");
        EnsureNotBlank(slug, "slug");
        if (parent?.ParentCategoryId is not null)
        {
            throw new DomainException("A category can only be placed under a top-level category.");
        }

        return new Category(name, slug, parent?.Id);
    }

    /// <summary>Changes the name only; the slug and parent never change.</summary>
    public void Rename(string name)
    {
        EnsureNotBlank(name, "name");
        Name = name;
    }

    private static void EnsureNotBlank(string value, string field)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new DomainException($"A category needs a {field}.");
        }
    }
}
